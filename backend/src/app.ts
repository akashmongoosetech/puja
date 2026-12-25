import express from 'express';
import { z } from 'zod';
import {
  getDb,
  saveDb,
  cacheGet,
  cacheSet,
  cacheInvalidate,
  toSafeUser,
  generateId,
  generateBookingRef,
  logAudit,
  pushNotification,
  countBookedSlots,
} from './config/database';
import { ENV } from './config/env';
import { requireAuth, requireAdmin, type AuthedRequest } from './middleware/auth';
import {
  hashPassword,
  verifyPassword,
  signAccessToken,
  verifyAccessToken,
  signPaymentOrder,
  verifyPaymentSignature,
  sanitizeText,
  isSafeHttpUrl,
  createRateLimiter,
  extractBearer,
  csvEscape,
} from './middleware/security';
import { registerSseClient, removeSseClient, broadcastEvent, type SseClient } from './services/eventsService';
import { adminConfigStatus, computeCouponDiscount, VALID_BOOKING_STATUSES } from './services/pricingService';
import { askPujaAssistant } from './services/geminiService';
import { getDemoCredentialsResponse, seedDemoAccountsIfDev } from './seeders/demoSeeder';
import type { BookingStatus, FestivalEvent, GalleryItem, Pandit, Puja } from './types/index';

const IS_PROD = ENV.IS_PROD;

export function createBackendApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));

  // Origin-allowlisted CORS for standalone frontend/backend deployment (never wildcard *)
  const allowedOrigins = new Set(
    [ENV.FRONTEND_ORIGIN, process.env.APP_URL]
      .filter(Boolean)
      .flatMap((o) => String(o).split(','))
      .map((s) => s.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (origin && allowedOrigins.has(origin.replace(/\/+$/, ''))) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  // Basic security headers (compatible with AI Studio preview iframe)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  // Initialize DB & seed on boot (demo accounts strictly dev-only)
  const bootDb = getDb();
  if (!IS_PROD && seedDemoAccountsIfDev(bootDb)) {
    saveDb();
  }

  const authLimiter = createRateLimiter(60_000, 30);
  const chatLimiter = createRateLimiter(60_000, 20);
  const publicWriteLimiter = createRateLimiter(60_000, 20);

  // SEO robots.txt & dynamic sitemap.xml
  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send('User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /user/\nSitemap: /sitemap.xml\n');
  });

  app.get('/sitemap.xml', (req, res) => {
    const db = getDb();
    const base = `${req.protocol}://${req.get('host')}`;
    const staticPaths = ['/', '/about', '/pujas', '/calendar', '/pandits', '/gallery', '/testimonials', '/contact'];
    const pujaPaths = db.pujas.filter((p) => p.published).map((p) => `/pujas/${p.slug}`);
    const urls = [...staticPaths, ...pujaPaths]
      .map((u) => `<url><loc>${base}${u}</loc><changefreq>weekly</changefreq></url>`)
      .join('');
    res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  });

  // Health Check
  app.get('/api/v1/health', (_req, res) => {
    const db = getDb();
    res.json({
      status: 'ok',
      pujas: db.pujas.length,
      timezone: 'Asia/Kolkata',
      razorpayMode: process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? 'live' : 'sandbox',
    });
  });

  // Server-Sent Events stream for real-time booking updates
  app.get('/api/v1/events', (req, res) => {
    const token = typeof req.query.token === 'string' ? req.query.token : extractBearer(req);
    const auth = token ? verifyAccessToken(token) : null;
    if (!auth) {
      res.status(401).end();
      return;
    }
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    const client: SseClient = { id: generateId('sse'), userId: auth.sub, role: auth.role, res };
    registerSseClient(client);
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
    const heartbeat = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(heartbeat);
      }
    }, 25_000);
    req.on('close', () => {
      clearInterval(heartbeat);
      removeSseClient(client);
    });
  });

  // ================= AUTH =================
  const registerSchema = z.object({
    firstName: z.string().trim().min(2).max(60),
    lastName: z.string().trim().min(1).max(60),
    email: z.string().trim().email().max(120),
    mobile: z.string().trim().min(8).max(18),
    username: z.string().trim().min(3).max(40).regex(/^[a-zA-Z0-9_.-]+$/),
    password: z.string().min(8).max(128),
  });

  app.post('/api/v1/auth/register', authLimiter, (req, res) => {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please check all registration fields.' });
      return;
    }
    const db = getDb();
    const email = parsed.data.email.toLowerCase();
    const username = parsed.data.username.toLowerCase();
    const mobile = parsed.data.mobile.replace(/\s+/g, '');

    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }
    if (db.users.some((u) => u.username.toLowerCase() === username)) {
      res.status(409).json({ error: 'This username is already taken.' });
      return;
    }
    if (db.users.some((u) => u.mobile.replace(/\s+/g, '') === mobile)) {
      res.status(409).json({ error: 'This mobile number is already registered.' });
      return;
    }

    const user = {
      id: generateId('usr'),
      firstName: sanitizeText(parsed.data.firstName, 60),
      lastName: sanitizeText(parsed.data.lastName, 60),
      email,
      mobile,
      username,
      passwordHash: hashPassword(parsed.data.password),
      role: 'USER' as const,
      active: true,
      verified: true,
      failedLogins: 0,
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    pushNotification(
      user.id,
      'Welcome to Mahakal Seva',
      'Your devotee account is ready. You can save family profiles and book online or offline pujas in Ujjain.',
      '/user/dashboard'
    );
    saveDb();

    const token = signAccessToken({
      sub: user.id,
      role: user.role,
      email: user.email,
      name: `${user.firstName} ${user.lastName}`,
    });
    res.status(201).json({ token, user: toSafeUser(user) });
  });

  app.post('/api/v1/auth/login', authLimiter, (req, res) => {
    const identifier = sanitizeText(req.body?.identifier, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!identifier || !password) {
      res.status(400).json({ error: 'Please enter your email, mobile, or username and password.' });
      return;
    }
    const db = getDb();
    const compactPhone = identifier.replace(/\s+/g, '');
    const user = db.users.find(
      (u) =>
        u.email.toLowerCase() === identifier ||
        u.username.toLowerCase() === identifier ||
        u.mobile.replace(/\s+/g, '') === compactPhone
    );
    if (!user) {
      res.status(401).json({ error: 'Invalid credentials. Please try again.' });
      return;
    }
    if (IS_PROD && user.email.toLowerCase().endsWith('.demo')) {
      res.status(401).json({ error: 'Invalid credentials. Please try again.' });
      return;
    }
    if (!user.active) {
      res.status(403).json({ error: 'This account has been deactivated. Contact support.' });
      return;
    }
    if (user.lockedUntil && new Date(user.lockedUntil).getTime() > Date.now()) {
      res.status(423).json({ error: 'Too many failed attempts. Please wait 15 minutes before trying again.' });
      return;
    }
    if (!verifyPassword(password, user.passwordHash)) {
      user.failedLogins += 1;
      if (user.failedLogins >= 5) {
        user.lockedUntil = new Date(Date.now() + 15 * 60_000).toISOString();
      }
      saveDb();
      res.status(401).json({ error: 'Invalid credentials. Please try again.' });
      return;
    }
    user.failedLogins = 0;
    user.lockedUntil = undefined;
    saveDb();

    const token = signAccessToken({
      sub: user.id,
      role: user.role,
      email: user.email,
      name: `${user.firstName} ${user.lastName}`,
    });
    res.json({ token, user: toSafeUser(user) });
  });

  app.get('/api/v1/auth/demo-accounts', (_req, res) => {
    res.json(getDemoCredentialsResponse());
  });

  app.get('/api/v1/auth/admin/status', (_req, res) => {
    res.json(adminConfigStatus());
  });

  app.post('/api/v1/auth/admin/setup', authLimiter, (req, res) => {
    const status = adminConfigStatus();
    if (status.configured) {
      res.status(403).json({ error: 'Administrator credentials are already configured.' });
      return;
    }
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid admin email.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Admin password must be at least 8 characters.' });
      return;
    }
    const db = getDb();
    db.adminConfig = {
      email,
      passwordHash: hashPassword(password),
      claimedAt: new Date().toISOString(),
    };
    logAudit(email, 'ADMIN_SETUP', 'Auth', 'Initial administrator credentials configured');
    saveDb();
    const token = signAccessToken({ sub: 'admin-root', role: 'ADMIN', email, name: 'Administrator' });
    res.status(201).json({
      token,
      user: {
        id: 'admin-root',
        firstName: 'Admin',
        lastName: 'Manager',
        email,
        mobile: '',
        username: 'admin',
        role: 'ADMIN',
        active: true,
        verified: true,
        createdAt: db.adminConfig.claimedAt,
      },
    });
  });

  app.post('/api/v1/auth/admin/login', authLimiter, (req, res) => {
    const emailOrUser = sanitizeText(req.body?.email || req.body?.identifier, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!emailOrUser || !password) {
      res.status(400).json({ error: 'Admin email and password are required.' });
      return;
    }
    if (IS_PROD && emailOrUser.endsWith('.demo')) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    const db = getDb();
    const envPass = process.env.ADMIN_PASSWORD?.trim();
    const envEmail = (process.env.ADMIN_EMAIL || 'admin@mahakalseva.local').trim().toLowerCase();

    // 1) Environment passcode takes top precedence for root admin
    if (envPass && emailOrUser === envEmail && password === envPass) {
      const token = signAccessToken({ sub: 'admin-root', role: 'ADMIN', email: envEmail, name: 'Administrator' });
      res.json({
        token,
        user: {
          id: 'admin-root',
          firstName: 'Admin',
          lastName: 'Manager',
          email: envEmail,
          mobile: '',
          username: 'admin',
          role: 'ADMIN',
          active: true,
          verified: true,
          createdAt: db.adminConfig?.claimedAt || new Date().toISOString(),
        },
      });
      return;
    }

    // 2) Claimed first-run root admin setup hash
    if (
      !envPass &&
      db.adminConfig &&
      emailOrUser === db.adminConfig.email.toLowerCase() &&
      verifyPassword(password, db.adminConfig.passwordHash)
    ) {
      const resolvedEmail = db.adminConfig.email;
      const token = signAccessToken({ sub: 'admin-root', role: 'ADMIN', email: resolvedEmail, name: 'Administrator' });
      res.json({
        token,
        user: {
          id: 'admin-root',
          firstName: 'Admin',
          lastName: 'Manager',
          email: resolvedEmail,
          mobile: '',
          username: 'admin',
          role: 'ADMIN',
          active: true,
          verified: true,
          createdAt: db.adminConfig.claimedAt,
        },
      });
      return;
    }

    // 3) Role-based ADMIN users stored in database (bcrypt-hashed, with lockout)
    const dbAdmin = db.users.find(
      (u) =>
        u.role === 'ADMIN' &&
        (u.email.toLowerCase() === emailOrUser || u.username.toLowerCase() === emailOrUser)
    );
    if (dbAdmin) {
      if (!dbAdmin.active) {
        res.status(403).json({ error: 'This administrator account has been deactivated.' });
        return;
      }
      if (dbAdmin.lockedUntil && new Date(dbAdmin.lockedUntil).getTime() > Date.now()) {
        res.status(423).json({ error: 'Too many failed attempts. Please wait 15 minutes before trying again.' });
        return;
      }
      if (!verifyPassword(password, dbAdmin.passwordHash)) {
        dbAdmin.failedLogins += 1;
        if (dbAdmin.failedLogins >= 5) {
          dbAdmin.lockedUntil = new Date(Date.now() + 15 * 60_000).toISOString();
        }
        saveDb();
        res.status(401).json({ error: 'Invalid administrator credentials.' });
        return;
      }
      dbAdmin.failedLogins = 0;
      dbAdmin.lockedUntil = undefined;
      saveDb();

      const token = signAccessToken({
        sub: dbAdmin.id,
        role: dbAdmin.role,
        email: dbAdmin.email,
        name: `${dbAdmin.firstName} ${dbAdmin.lastName}`,
      });
      res.json({ token, user: toSafeUser(dbAdmin) });
      return;
    }

    if (!envPass && !db.adminConfig) {
      res.status(400).json({ error: 'Admin account is not set up yet. Complete first-run setup.' });
      return;
    }

    res.status(401).json({ error: 'Invalid administrator credentials.' });
  });

  app.get('/api/v1/auth/me', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    const db = getDb();
    const user = db.users.find((u) => u.id === auth.sub);
    if (user) {
      res.json({ user: toSafeUser(user) });
      return;
    }
    if (auth.role === 'ADMIN' && auth.sub === 'admin-root') {
      res.json({
        user: {
          id: 'admin-root',
          firstName: 'Admin',
          lastName: 'Manager',
          email: auth.email,
          mobile: '',
          username: 'admin',
          role: 'ADMIN',
          active: true,
          verified: true,
          createdAt: db.adminConfig?.claimedAt || new Date().toISOString(),
        },
      });
      return;
    }
    res.status(404).json({ error: 'User not found.' });
  });

  app.post('/api/v1/auth/change-password', requireAuth, (req: AuthedRequest, res) => {
    const auth = req.auth!;
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }
    const db = getDb();
    const dbUser = db.users.find((u) => u.id === auth.sub);
    if (dbUser) {
      if (!verifyPassword(currentPassword, dbUser.passwordHash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      dbUser.passwordHash = hashPassword(newPassword);
      saveDb();
      res.json({ ok: true });
      return;
    }
    if (auth.role === 'ADMIN') {
      if (process.env.ADMIN_PASSWORD) {
        res.status(400).json({ error: 'Admin password is managed by environment secret ADMIN_PASSWORD.' });
        return;
      }
      if (!db.adminConfig || !verifyPassword(currentPassword, db.adminConfig.passwordHash)) {
        res.status(401).json({ error: 'Current password is incorrect.' });
        return;
      }
      db.adminConfig.passwordHash = hashPassword(newPassword);
      saveDb();
      res.json({ ok: true });
      return;
    }
    res.status(404).json({ error: 'Account not found.' });
  });

  // ================= PUBLIC CATALOG & CMS =================
  app.get('/api/v1/settings', (_req, res) => {
    const cached = cacheGet('settings');
    if (cached) {
      res.json(cached);
      return;
    }
    const data = getDb().settings;
    cacheSet('settings', data, 30_000);
    res.json(data);
  });

  app.get('/api/v1/categories', (_req, res) => {
    const cached = cacheGet('categories');
    if (cached) {
      res.json(cached);
      return;
    }
    const cats = [...getDb().categories].sort((a, b) => a.displayOrder - b.displayOrder);
    cacheSet('categories', cats, 30_000);
    res.json(cats);
  });

  app.get('/api/v1/pujas', (req, res) => {
    const db = getDb();
    const search = sanitizeText(req.query.search, 100).toLowerCase();
    const category = sanitizeText(req.query.category, 60);
    const mode = sanitizeText(req.query.mode, 20);
    const featured = req.query.featured === 'true';
    const maxPrice = Number(req.query.maxPrice || 0);
    const sort = sanitizeText(req.query.sort, 30) || 'popularity';

    let items = db.pujas.filter((p) => p.published);
    if (search) {
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(search) ||
          (p.hindiName && p.hindiName.includes(search)) ||
          p.shortIntro.toLowerCase().includes(search) ||
          p.categorySlug.toLowerCase().includes(search)
      );
    }
    if (category && category !== 'all') {
      items = items.filter((p) => p.categorySlug === category);
    }
    if (mode === 'online') items = items.filter((p) => p.onlineAvailable);
    if (mode === 'offline') items = items.filter((p) => p.offlineAvailable);
    if (featured) items = items.filter((p) => p.featured);
    if (maxPrice > 0) items = items.filter((p) => p.startingPriceInr <= maxPrice);

    if (sort === 'price_asc') items.sort((a, b) => a.startingPriceInr - b.startingPriceInr);
    else if (sort === 'price_desc') items.sort((a, b) => b.startingPriceInr - a.startingPriceInr);
    else items.sort((a, b) => b.popularity - a.popularity);

    res.json({ items, total: items.length });
  });

  app.get('/api/v1/pujas/:slug', (req, res) => {
    const slug = sanitizeText(req.params.slug, 100);
    const db = getDb();
    const puja = db.pujas.find((p) => p.slug === slug && p.published);
    if (!puja) {
      res.status(404).json({ error: 'Puja not found.' });
      return;
    }
    const related = db.pujas.filter((p) => p.published && puja.relatedSlugs.includes(p.slug)).slice(0, 3);
    const testimonials = db.testimonials.filter((t) => t.approved && t.pujaName.toLowerCase().includes(puja.name.split(' ')[0].toLowerCase()));
    res.json({ puja, related, testimonials });
  });

  app.get('/api/v1/pandits', (_req, res) => {
    res.json(getDb().pandits.filter((p) => p.active));
  });

  app.get('/api/v1/calendar', (_req, res) => {
    const events = [...getDb().festivals].sort((a, b) => a.date.localeCompare(b.date));
    res.json(events);
  });

  app.get('/api/v1/gallery', (req, res) => {
    const cat = sanitizeText(req.query.category, 60);
    let items = getDb().gallery;
    if (cat && cat !== 'All') items = items.filter((g) => g.category === cat);
    res.json(items);
  });

  app.get('/api/v1/testimonials', (_req, res) => {
    res.json(getDb().testimonials.filter((t) => t.approved));
  });

  app.post('/api/v1/testimonials', requireAuth, publicWriteLimiter, (req: AuthedRequest, res) => {
    const name = sanitizeText(req.body?.name, 80);
    const city = sanitizeText(req.body?.city, 60);
    const pujaName = sanitizeText(req.body?.pujaName, 80);
    const comment = sanitizeText(req.body?.comment, 600);
    const rating = Math.min(5, Math.max(1, Number(req.body?.rating || 5)));
    if (!name || !city || !comment) {
      res.status(400).json({ error: 'Name, city, and experience text are required.' });
      return;
    }
    const db = getDb();
    db.testimonials.unshift({
      id: generateId('test'),
      userId: req.auth!.sub,
      name,
      city,
      pujaName: pujaName || 'Ujjain Puja',
      rating,
      comment,
      approved: false,
      createdAt: new Date().toISOString(),
    });
    saveDb();
    res.status(201).json({ message: 'Thank you. Your review has been submitted for admin approval.' });
  });

  app.get('/api/v1/faqs', (_req, res) => {
    res.json(getDb().faqs);
  });

  app.post('/api/v1/contacts', publicWriteLimiter, (req, res) => {
    const name = sanitizeText(req.body?.name, 80);
    const email = sanitizeText(req.body?.email, 120);
    const mobile = sanitizeText(req.body?.mobile, 20);
    const subject = sanitizeText(req.body?.subject, 120);
    const message = sanitizeText(req.body?.message, 1500);
    const pref = req.body?.preferredContact;
    const preferredContact = pref === 'phone' || pref === 'whatsapp' ? pref : 'email';
    if (!name || !email || !email.includes('@') || !message) {
      res.status(400).json({ error: 'Please provide your name, valid email, and message.' });
      return;
    }
    const db = getDb();
    const inquiry = {
      id: generateId('inq'),
      name,
      email,
      mobile,
      subject: subject || 'General Puja Inquiry',
      message,
      preferredContact: preferredContact as 'email' | 'phone' | 'whatsapp',
      status: 'New' as const,
      createdAt: new Date().toISOString(),
    };
    db.contacts.unshift(inquiry);
    saveDb();
    res.status(201).json({ message: 'Your inquiry has been received. Our team will respond shortly.', id: inquiry.id });
  });

  app.post('/api/v1/newsletter', publicWriteLimiter, (req, res) => {
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    const db = getDb();
    if (!db.newsletter.some((n) => n.email === email)) {
      db.newsletter.push({ id: generateId('nws'), email, createdAt: new Date().toISOString() });
      saveDb();
    }
    res.json({ message: 'Subscribed to upcoming festival and muhurat updates.' });
  });

  // ================= AVAILABILITY & COUPONS =================
  app.get('/api/v1/availability/:pujaSlug', (req, res) => {
    const db = getDb();
    const puja = db.pujas.find((p) => p.slug === req.params.pujaSlug && p.published);
    const date = sanitizeText(req.query.date, 20);
    if (!puja) {
      res.status(404).json({ error: 'Puja not found.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Invalid date format (use YYYY-MM-DD).' });
      return;
    }
    const slots = puja.timeSlots.map((slot) => {
      const booked = countBookedSlots(puja.id, date, slot);
      const remaining = Math.max(0, puja.maxBookingsPerSlot - booked);
      return { slot, remaining, available: remaining > 0 };
    });
    res.json({ date, timezone: 'Asia/Kolkata', slots });
  });

  app.post('/api/v1/coupons/validate', requireAuth, (req, res) => {
    const code = sanitizeText(req.body?.code, 40);
    const pujaSlug = sanitizeText(req.body?.pujaSlug, 100);
    const packageId = sanitizeText(req.body?.packageId, 40);
    const mode = req.body?.mode === 'offline' ? 'offline' : 'online';
    const db = getDb();
    const puja = db.pujas.find((p) => p.slug === pujaSlug);
    const pkg = puja?.packages.find((pk) => pk.id === packageId);
    if (!puja || !pkg) {
      res.status(404).json({ error: 'Invalid puja or package.' });
      return;
    }
    const result = computeCouponDiscount(code, pkg.priceInr, mode);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ valid: true, discountInr: result.discountInr, code: result.appliedCode });
  });

  // ================= USER PROFILE, FAMILY & WISHLIST =================
  app.put('/api/v1/users/profile', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.auth!.sub);
    if (!user) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    if (req.body?.firstName) user.firstName = sanitizeText(req.body.firstName, 60);
    if (req.body?.lastName) user.lastName = sanitizeText(req.body.lastName, 60);
    if (req.body?.mobile) user.mobile = sanitizeText(req.body.mobile, 18);
    saveDb();
    res.json({ user: toSafeUser(user) });
  });

  app.get('/api/v1/users/family', requireAuth, (req: AuthedRequest, res) => {
    res.json(getDb().devoteeProfiles.filter((f) => f.userId === req.auth!.sub));
  });

  app.post('/api/v1/users/family', requireAuth, (req: AuthedRequest, res) => {
    const fullName = sanitizeText(req.body?.fullName, 100);
    const gotra = sanitizeText(req.body?.gotra, 60);
    const relation = sanitizeText(req.body?.relation, 40) || 'Self';
    const label = sanitizeText(req.body?.label, 40) || fullName;
    if (!fullName || !gotra) {
      res.status(400).json({ error: 'Full name and Gotra are required.' });
      return;
    }
    const db = getDb();
    const isDefault = Boolean(req.body?.isDefault);
    if (isDefault) {
      db.devoteeProfiles
        .filter((f) => f.userId === req.auth!.sub)
        .forEach((f) => {
          f.isDefault = false;
        });
    }
    const profile = {
      id: generateId('fam'),
      userId: req.auth!.sub,
      label,
      fullName,
      relation,
      gotra,
      nakshatra: sanitizeText(req.body?.nakshatra, 50),
      rashi: sanitizeText(req.body?.rashi, 50),
      dob: sanitizeText(req.body?.dob, 20),
      phone: sanitizeText(req.body?.phone, 20),
      isDefault,
      createdAt: new Date().toISOString(),
    };
    db.devoteeProfiles.push(profile);
    saveDb();
    res.status(201).json(profile);
  });

  app.delete('/api/v1/users/family/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const idx = db.devoteeProfiles.findIndex((f) => f.id === req.params.id && f.userId === req.auth!.sub);
    if (idx === -1) {
      res.status(404).json({ error: 'Family profile not found.' });
      return;
    }
    db.devoteeProfiles.splice(idx, 1);
    saveDb();
    res.json({ ok: true });
  });

  app.get('/api/v1/users/wishlist', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const slugs = db.wishlists[req.auth!.sub] || [];
    const items = db.pujas.filter((p) => slugs.includes(p.slug));
    res.json({ slugs, items });
  });

  app.post('/api/v1/users/wishlist', requireAuth, (req: AuthedRequest, res) => {
    const slug = sanitizeText(req.body?.slug, 100);
    const db = getDb();
    const list = new Set(db.wishlists[req.auth!.sub] || []);
    if (list.has(slug)) list.delete(slug);
    else if (db.pujas.some((p) => p.slug === slug)) list.add(slug);
    db.wishlists[req.auth!.sub] = Array.from(list);
    saveDb();
    res.json({ slugs: db.wishlists[req.auth!.sub] });
  });

  app.get('/api/v1/notifications', requireAuth, (req: AuthedRequest, res) => {
    const items = getDb().notifications.filter((n) => n.userId === req.auth!.sub);
    res.json(items);
  });

  app.post('/api/v1/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const item = db.notifications.find((n) => n.id === req.params.id && n.userId === req.auth!.sub);
    if (item) {
      item.read = true;
      saveDb();
    }
    res.json({ ok: true });
  });

  // ================= BOOKINGS & PAYMENTS =================
  const bookingOrderSchema = z.object({
    pujaSlug: z.string().trim().min(2).max(100),
    mode: z.enum(['online', 'offline']),
    packageId: z.string().trim().min(1).max(40),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    timeSlot: z.string().trim().min(2).max(30),
    couponCode: z.string().trim().max(40).optional(),
    paymentOption: z.enum(['full', 'advance']),
    devotee: z.object({
      firstName: z.string().trim().min(1).max(60),
      lastName: z.string().trim().min(1).max(60),
      mobile: z.string().trim().min(8).max(20),
      email: z.string().trim().email().max(120),
      gotra: z.string().trim().min(1).max(60),
      nakshatra: z.string().trim().max(50).optional(),
      rashi: z.string().trim().max(50).optional(),
      dob: z.string().trim().max(20).optional(),
      familyMembers: z.string().trim().max(300).optional(),
      city: z.string().trim().min(1).max(80),
      country: z.string().trim().min(1).max(80),
      participants: z.coerce.number().int().min(1).max(25),
      preferredLanguage: z.string().trim().min(2).max(40),
      specialInstructions: z.string().trim().max(500).optional(),
    }),
  });

  app.post('/api/v1/bookings/order', requireAuth, (req: AuthedRequest, res) => {
    const parsed = bookingOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Please complete all required booking details.' });
      return;
    }
    const db = getDb();
    const { pujaSlug, mode, packageId, date, timeSlot, couponCode, paymentOption, devotee } = parsed.data;
    const puja = db.pujas.find((p) => p.slug === pujaSlug && p.published);
    if (!puja) {
      res.status(404).json({ error: 'Selected puja is unavailable.' });
      return;
    }
    if (mode === 'online' && !puja.onlineAvailable) {
      res.status(400).json({ error: 'Online participation is not available for this puja.' });
      return;
    }
    if (mode === 'offline' && !puja.offlineAvailable) {
      res.status(400).json({ error: 'In-person booking is not available for this puja.' });
      return;
    }
    const pkg = puja.packages.find((pk) => pk.id === packageId);
    if (!pkg) {
      res.status(400).json({ error: 'Selected package not found.' });
      return;
    }
    if (!puja.timeSlots.includes(timeSlot)) {
      res.status(400).json({ error: 'Selected time slot is invalid.' });
      return;
    }
    if (countBookedSlots(puja.id, date, timeSlot) >= puja.maxBookingsPerSlot) {
      res.status(409).json({ error: 'That time slot is now full. Please pick another date or slot.' });
      return;
    }

    // Server-side authoritative pricing calculation
    const subtotalInr = pkg.priceInr;
    const couponCheck = computeCouponDiscount(couponCode, subtotalInr, mode);
    if (couponCode && couponCheck.error) {
      res.status(400).json({ error: couponCheck.error });
      return;
    }
    const discountInr = couponCheck.discountInr;
    const totalInr = Math.max(0, subtotalInr - discountInr);
    const amountDueNowInr =
      paymentOption === 'advance' ? Math.round((totalInr * db.settings.advancePercent) / 100) : totalInr;

    const now = new Date().toISOString();
    const bookingId = generateId('bk');
    const bookingRef = generateBookingRef(db);
    const orderId = `order_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

    const booking = {
      id: bookingId,
      bookingRef,
      userId: req.auth!.sub,
      pujaId: puja.id,
      pujaSlug: puja.slug,
      pujaName: puja.name,
      pujaImage: puja.imageUrl,
      mode,
      packageId: pkg.id,
      packageName: pkg.name,
      date,
      timeSlot,
      devotee: {
        ...devotee,
        familyMembers: devotee.familyMembers || '',
      },
      subtotalInr,
      discountInr,
      totalInr,
      amountPaidInr: 0,
      couponCode: couponCheck.appliedCode,
      paymentOption,
      paymentStatus: 'pending' as const,
      status: 'Awaiting Payment' as const,
      venueAddress: mode === 'offline' ? puja.venueInfo : undefined,
      statusHistory: [
        {
          status: 'Awaiting Payment' as const,
          note: `Order created (${orderId})`,
          actor: req.auth!.email,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };

    const paymentRecord = {
      id: generateId('pay'),
      paymentRef: `PAY-${bookingRef}`,
      orderId,
      bookingId,
      bookingRef,
      userId: req.auth!.sub,
      amountInr: amountDueNowInr,
      method: 'Pending',
      gateway: (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? 'razorpay' : 'sandbox') as 'razorpay' | 'sandbox',
      status: 'pending' as const,
      createdAt: now,
    };

    db.bookings.unshift(booking);
    db.payments.unshift(paymentRecord);
    saveDb();

    res.status(201).json({
      booking,
      order: {
        orderId,
        paymentId: paymentRecord.id,
        amountInr: amountDueNowInr,
        totalInr,
        currency: 'INR',
        gateway: paymentRecord.gateway,
        // For verifiable sandbox preview checkout only (never exposed for live Razorpay secret)
        previewSignatureToken:
          paymentRecord.gateway === 'sandbox' ? signPaymentOrder(orderId, `pay_${orderId}`) : undefined,
      },
    });
  });

  app.post('/api/v1/bookings/:id/verify-payment', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id && b.userId === req.auth!.sub);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const payment = db.payments.find((p) => p.bookingId === booking.id);
    if (!payment) {
      res.status(404).json({ error: 'Payment order not found.' });
      return;
    }
    // Idempotency guard preventing duplicate payment processing
    if (payment.status === 'paid') {
      res.json({ booking, payment, alreadyVerified: true });
      return;
    }

    const orderId = sanitizeText(req.body?.orderId, 100);
    const gatewayPaymentId = sanitizeText(req.body?.gatewayPaymentId, 100) || `pay_${payment.orderId}`;
    const signature = sanitizeText(req.body?.signature, 200);
    const method = sanitizeText(req.body?.method, 40) || 'UPI';

    if (orderId !== payment.orderId || !verifyPaymentSignature(orderId, gatewayPaymentId, signature)) {
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }

    const now = new Date().toISOString();
    payment.status = 'paid';
    payment.method = method;
    payment.transactionId = gatewayPaymentId;
    payment.verifiedAt = now;

    booking.paymentStatus = 'paid';
    booking.amountPaidInr = payment.amountInr;
    booking.status = 'Confirmed';
    booking.updatedAt = now;
    booking.statusHistory.push({
      status: 'Confirmed',
      note: `${booking.paymentOption === 'advance' ? `${db.settings.advancePercent}% advance` : 'Full payment'} verified via ${method} (${gatewayPaymentId})`,
      actor: 'System',
      timestamp: now,
    });

    if (booking.couponCode) {
      const cpn = db.coupons.find((c) => c.code === booking.couponCode);
      if (cpn) cpn.usedCount += 1;
    }

    pushNotification(
      booking.userId,
      `Booking Confirmed: ${booking.bookingRef}`,
      `${booking.pujaName} (${booking.mode}) scheduled for ${booking.date} at ${booking.timeSlot} IST.`,
      '/user/dashboard'
    );
    logAudit(req.auth!.email, 'PAYMENT_VERIFIED', booking.bookingRef, `₹${payment.amountInr} via ${method}`);
    saveDb();

    broadcastEvent('booking_updated', { bookingId: booking.id, bookingRef: booking.bookingRef, status: booking.status }, booking.userId);
    res.json({ booking, payment });
  });

  app.get('/api/v1/bookings/mine', requireAuth, (req: AuthedRequest, res) => {
    const items = getDb().bookings.filter((b) => b.userId === req.auth!.sub);
    res.json(items);
  });

  app.get('/api/v1/bookings/:id', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (booking.userId !== req.auth!.sub && req.auth!.role !== 'ADMIN') {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    const payments = db.payments.filter((p) => p.bookingId === booking.id);
    res.json({ booking, payments });
  });

  app.post('/api/v1/bookings/:id/cancel', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id && b.userId === req.auth!.sub);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    if (['Completed', 'Cancelled', 'Refunded'].includes(booking.status)) {
      res.status(400).json({ error: `Cannot cancel a ${booking.status.toLowerCase()} booking.` });
      return;
    }
    const reason = sanitizeText(req.body?.reason, 300) || 'Requested by devotee';
    const now = new Date().toISOString();
    booking.status = booking.paymentStatus === 'paid' ? 'Refund Requested' : 'Cancelled';
    booking.updatedAt = now;
    booking.statusHistory.push({
      status: booking.status,
      note: reason,
      actor: req.auth!.email,
      timestamp: now,
    });
    pushNotification(booking.userId, `Cancellation update: ${booking.bookingRef}`, `Status updated to ${booking.status}.`, '/user/dashboard');
    saveDb();
    broadcastEvent('booking_updated', { bookingId: booking.id, status: booking.status }, booking.userId);
    res.json({ booking });
  });

  app.post('/api/v1/bookings/:id/reschedule', requireAuth, (req: AuthedRequest, res) => {
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id && b.userId === req.auth!.sub);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const requestedDate = sanitizeText(req.body?.date, 20);
    const requestedSlot = sanitizeText(req.body?.timeSlot, 30);
    const reason = sanitizeText(req.body?.reason, 300);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate) || !requestedSlot) {
      res.status(400).json({ error: 'Please select a valid new date and time slot.' });
      return;
    }
    booking.rescheduleRequest = {
      requestedDate,
      requestedSlot,
      reason: reason || 'Schedule adjustment',
      status: 'pending',
      requestedAt: new Date().toISOString(),
    };
    booking.updatedAt = new Date().toISOString();
    saveDb();
    res.json({ booking });
  });

  app.get('/api/v1/payments/mine', requireAuth, (req: AuthedRequest, res) => {
    res.json(getDb().payments.filter((p) => p.userId === req.auth!.sub));
  });

  // ================= SUPPORT TICKETS =================
  app.get('/api/v1/support', requireAuth, (req: AuthedRequest, res) => {
    res.json(getDb().supportTickets.filter((t) => t.userId === req.auth!.sub));
  });

  app.post('/api/v1/support', requireAuth, (req: AuthedRequest, res) => {
    const subject = sanitizeText(req.body?.subject, 120);
    const category = sanitizeText(req.body?.category, 60) || 'Booking Help';
    const bookingRef = sanitizeText(req.body?.bookingRef, 40);
    const message = sanitizeText(req.body?.message, 1500);
    const priority = req.body?.priority === 'Urgent' || req.body?.priority === 'Low' ? req.body.priority : 'Normal';
    if (!subject || !message) {
      res.status(400).json({ error: 'Subject and message are required.' });
      return;
    }
    const db = getDb();
    const now = new Date().toISOString();
    const ticket = {
      id: generateId('tkt'),
      ticketRef: `SUP-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: req.auth!.sub,
      userEmail: req.auth!.email,
      bookingRef: bookingRef || undefined,
      category,
      priority: priority as 'Low' | 'Normal' | 'Urgent',
      subject,
      status: 'Open' as const,
      messages: [
        {
          id: generateId('msg'),
          senderRole: 'USER' as const,
          senderName: req.auth!.name,
          text: message,
          timestamp: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    db.supportTickets.unshift(ticket);
    saveDb();
    res.status(201).json(ticket);
  });

  app.post('/api/v1/support/:id/reply', requireAuth, (req: AuthedRequest, res) => {
    const text = sanitizeText(req.body?.text, 1500);
    if (!text) {
      res.status(400).json({ error: 'Reply text is required.' });
      return;
    }
    const db = getDb();
    const ticket = db.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket || (ticket.userId !== req.auth!.sub && req.auth!.role !== 'ADMIN')) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    ticket.messages.push({
      id: generateId('msg'),
      senderRole: req.auth!.role,
      senderName: req.auth!.name,
      text,
      timestamp: new Date().toISOString(),
    });
    ticket.updatedAt = new Date().toISOString();
    saveDb();
    res.json(ticket);
  });

  // ================= GEMINI AI CHATBOT =================
  app.post('/api/v1/chatbot', chatLimiter, async (req, res) => {
    const message = sanitizeText(req.body?.message, 800);
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history = rawHistory
      .filter((h: unknown): h is { role: 'user' | 'assistant'; text: string } => {
        return Boolean(
          h &&
            typeof h === 'object' &&
            ((h as { role?: unknown }).role === 'user' || (h as { role?: unknown }).role === 'assistant') &&
            typeof (h as { text?: unknown }).text === 'string'
        );
      })
      .map((h: { role: 'user' | 'assistant'; text: string }) => ({ role: h.role, text: sanitizeText(h.text, 600) }))
      .slice(-6);

    if (!message) {
      res.status(400).json({ error: 'Please enter a question.' });
      return;
    }

    try {
      const result = await askPujaAssistant(message, history);
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Assistant error';
      if (msg === 'GEMINI_API_KEY_MISSING') {
        res.status(503).json({
          error: 'The AI Puja Guide is awaiting API key configuration in Settings > Secrets. You can browse all pujas or reach our team on /contact.',
        });
        return;
      }
      console.error('Gemini chatbot error:', err);
      res.status(502).json({
        error: 'The Puja Guide could not respond right now. Please try again in a moment or contact our support desk.',
      });
    }
  });

  // ================= ADMIN PORTAL APIs =================
  app.get('/api/v1/admin/analytics', requireAdmin, (_req, res) => {
    const db = getDb();
    const totalRevenue = db.payments
      .filter((p) => p.status === 'paid')
      .reduce((acc, p) => acc + p.amountInr, 0);
    const todayStr = new Date().toISOString().slice(0, 10);

    const statusCounts: Record<string, number> = {};
    const pujaCounts: Record<string, { name: string; bookings: number; revenue: number }> = {};
    const monthBuckets: Record<string, { month: string; revenue: number; bookings: number }> = {};

    for (const b of db.bookings) {
      statusCounts[b.status] = (statusCounts[b.status] || 0) + 1;
      if (!pujaCounts[b.pujaSlug]) {
        pujaCounts[b.pujaSlug] = { name: b.pujaName, bookings: 0, revenue: 0 };
      }
      pujaCounts[b.pujaSlug].bookings += 1;
      if (b.paymentStatus === 'paid') {
        pujaCounts[b.pujaSlug].revenue += b.amountPaidInr;
      }
      const mk = b.createdAt.slice(0, 7);
      if (!monthBuckets[mk]) {
        monthBuckets[mk] = { month: mk, revenue: 0, bookings: 0 };
      }
      monthBuckets[mk].bookings += 1;
      if (b.paymentStatus === 'paid') {
        monthBuckets[mk].revenue += b.amountPaidInr;
      }
    }

    res.json({
      kpis: {
        totalRevenue,
        totalBookings: db.bookings.length,
        todayBookings: db.bookings.filter((b) => b.date === todayStr || b.createdAt.slice(0, 10) === todayStr).length,
        confirmedBookings: db.bookings.filter((b) => b.status === 'Confirmed' || b.status === 'Pandit Assigned' || b.status === 'Scheduled').length,
        completedBookings: db.bookings.filter((b) => b.status === 'Completed').length,
        pendingBookings: db.bookings.filter((b) => b.status === 'Pending' || b.status === 'Awaiting Payment').length,
        refundRequests: db.bookings.filter((b) => b.status === 'Refund Requested').length,
        totalUsers: db.users.length,
        activePujas: db.pujas.filter((p) => p.published).length,
        onlineBookings: db.bookings.filter((b) => b.mode === 'online').length,
        offlineBookings: db.bookings.filter((b) => b.mode === 'offline').length,
        openInquiries: db.contacts.filter((c) => c.status === 'New').length,
      },
      monthly: Object.values(monthBuckets).sort((a, b) => a.month.localeCompare(b.month)),
      modeBreakdown: [
        { name: 'Online', value: db.bookings.filter((b) => b.mode === 'online').length },
        { name: 'Offline', value: db.bookings.filter((b) => b.mode === 'offline').length },
      ],
      popularPujas: Object.values(pujaCounts)
        .sort((a, b) => b.bookings - a.bookings)
        .slice(0, 6),
      statusBreakdown: Object.entries(statusCounts).map(([name, value]) => ({ name, value })),
    });
  });

  app.get('/api/v1/admin/bookings', requireAdmin, (_req, res) => {
    res.json(getDb().bookings);
  });

  app.get('/api/v1/admin/bookings/export', requireAdmin, (_req, res) => {
    const db = getDb();
    const header = ['Booking Ref', 'Puja', 'Mode', 'Package', 'Date', 'Slot', 'Devotee', 'Gotra', 'City', 'Total INR', 'Paid INR', 'Status', 'Pandit'];
    const rows = db.bookings.map((b) => [
      b.bookingRef,
      b.pujaName,
      b.mode,
      b.packageName,
      b.date,
      b.timeSlot,
      `${b.devotee.firstName} ${b.devotee.lastName}`,
      b.devotee.gotra,
      b.devotee.city,
      b.totalInr,
      b.amountPaidInr,
      b.status,
      b.assignedPanditName || '',
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="mahakal-seva-bookings.csv"');
    res.send(csv);
  });

  app.patch('/api/v1/admin/bookings/:id/status', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const status = req.body?.status as BookingStatus;
    if (!VALID_BOOKING_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid booking status.' });
      return;
    }
    const note = sanitizeText(req.body?.note, 400) || `Status updated to ${status}`;
    const now = new Date().toISOString();
    booking.status = status;
    if (req.body?.internalNotes !== undefined) booking.internalNotes = sanitizeText(req.body.internalNotes, 600);
    if (req.body?.customerNotes !== undefined) booking.customerNotes = sanitizeText(req.body.customerNotes, 600);
    booking.updatedAt = now;
    booking.statusHistory.push({ status, note, actor: req.auth!.email, timestamp: now });
    pushNotification(booking.userId, `${booking.bookingRef} is now ${status}`, note, '/user/dashboard');
    logAudit(req.auth!.email, 'BOOKING_STATUS', booking.bookingRef, `${status} — ${note}`);
    saveDb();
    broadcastEvent('booking_updated', { bookingId: booking.id, bookingRef: booking.bookingRef, status }, booking.userId);
    res.json(booking);
  });

  app.patch('/api/v1/admin/bookings/:id/assign-pandit', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    const pandit = db.pandits.find((p) => p.id === req.body?.panditId);
    if (!booking || !pandit) {
      res.status(404).json({ error: 'Booking or pandit not found.' });
      return;
    }
    const now = new Date().toISOString();
    booking.assignedPanditId = pandit.id;
    booking.assignedPanditName = pandit.fullName;
    if (booking.status === 'Confirmed' || booking.status === 'Pending') {
      booking.status = 'Pandit Assigned';
    }
    booking.updatedAt = now;
    booking.statusHistory.push({
      status: booking.status,
      note: `Assigned to ${pandit.fullName}`,
      actor: req.auth!.email,
      timestamp: now,
    });
    pushNotification(booking.userId, `Pandit Assigned: ${booking.bookingRef}`, `${pandit.fullName} will conduct your ${booking.pujaName}.`, '/user/dashboard');
    logAudit(req.auth!.email, 'ASSIGN_PANDIT', booking.bookingRef, pandit.fullName);
    saveDb();
    broadcastEvent('booking_updated', { bookingId: booking.id, status: booking.status, panditName: pandit.fullName }, booking.userId);
    res.json(booking);
  });

  app.patch('/api/v1/admin/bookings/:id/meeting', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }
    const meetingLink = sanitizeText(req.body?.meetingLink, 300);
    if (meetingLink && !isSafeHttpUrl(meetingLink)) {
      res.status(400).json({ error: 'Meeting link must be an http(s) URL.' });
      return;
    }
    if (meetingLink) booking.meetingLink = meetingLink;
    if (req.body?.meetingPasscode !== undefined) booking.meetingPasscode = sanitizeText(req.body.meetingPasscode, 60);
    if (req.body?.venueAddress !== undefined) booking.venueAddress = sanitizeText(req.body.venueAddress, 300);
    if (meetingLink && booking.status === 'Pandit Assigned') {
      booking.status = 'Scheduled';
    }
    booking.updatedAt = new Date().toISOString();
    booking.statusHistory.push({
      status: booking.status,
      note: meetingLink ? 'Live video call link shared' : 'Venue details updated',
      actor: req.auth!.email,
      timestamp: booking.updatedAt,
    });
    pushNotification(booking.userId, `Session Details Ready: ${booking.bookingRef}`, 'Your live video link or venue guidance has been updated.', '/user/dashboard');
    saveDb();
    broadcastEvent('booking_updated', { bookingId: booking.id, status: booking.status }, booking.userId);
    res.json(booking);
  });

  app.patch('/api/v1/admin/bookings/:id/reschedule', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const booking = db.bookings.find((b) => b.id === req.params.id);
    if (!booking || !booking.rescheduleRequest) {
      res.status(404).json({ error: 'Reschedule request not found.' });
      return;
    }
    const approve = Boolean(req.body?.approve);
    booking.rescheduleRequest.status = approve ? 'approved' : 'rejected';
    if (approve) {
      booking.date = booking.rescheduleRequest.requestedDate;
      booking.timeSlot = booking.rescheduleRequest.requestedSlot;
    }
    booking.updatedAt = new Date().toISOString();
    booking.statusHistory.push({
      status: booking.status,
      note: approve
        ? `Rescheduled to ${booking.date} ${booking.timeSlot}`
        : 'Reschedule request declined',
      actor: req.auth!.email,
      timestamp: booking.updatedAt,
    });
    saveDb();
    res.json(booking);
  });

  // Admin Puja CRUD
  app.get('/api/v1/admin/pujas', requireAdmin, (_req, res) => {
    res.json(getDb().pujas);
  });

  app.post('/api/v1/admin/pujas', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 100);
    const slug = sanitizeText(req.body?.slug, 100).toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const startingPriceInr = Math.max(100, Number(req.body?.startingPriceInr || 2100));
    if (!name || !slug) {
      res.status(400).json({ error: 'Puja name and URL slug are required.' });
      return;
    }
    if (db.pujas.some((p) => p.slug === slug)) {
      res.status(409).json({ error: 'A puja with this slug already exists.' });
      return;
    }
    const newPuja: Puja = {
      id: generateId('puja'),
      slug,
      name,
      hindiName: sanitizeText(req.body?.hindiName, 100),
      categorySlug: sanitizeText(req.body?.categorySlug, 60) || 'special-pujas',
      shortIntro: sanitizeText(req.body?.shortIntro, 300) || `Authentic ${name} arranged in Ujjain.`,
      description: sanitizeText(req.body?.description, 2000) || `Traditional Vedic ${name} performed by experienced pandits in Ujjain.`,
      significance: sanitizeText(req.body?.significance, 800) || 'Rooted in Ujjain’s Vedic traditions.',
      purpose: sanitizeText(req.body?.purpose, 500) || 'Spiritual peace and devotional sankalp.',
      whoCanPerform: sanitizeText(req.body?.whoCanPerform, 400) || 'Individuals and families.',
      traditionalBenefits: ['Authentic Shastric procedure', 'Experienced pandit guidance'],
      samagri: ['Kalash & coconut', 'Fresh flowers & garlands', 'Havan samagri'],
      procedure: ['Ganesh Vandana & Sankalp', 'Main ritual & mantra jaap', 'Aarti & Prasad'],
      duration: sanitizeText(req.body?.duration, 60) || '2 hours',
      imageUrl: isSafeHttpUrl(String(req.body?.imageUrl || '')) && req.body?.imageUrl
        ? String(req.body.imageUrl)
        : '/src/assets/images/puja_mangal_havan_1798178019814.jpg',
      onlineAvailable: req.body?.onlineAvailable !== false,
      offlineAvailable: req.body?.offlineAvailable !== false,
      liveVideoSupported: req.body?.onlineAvailable !== false,
      venueInfo: sanitizeText(req.body?.venueInfo, 300) || 'Private ritual hall in Ujjain.',
      startingPriceInr,
      packages: [
        { id: 'basic', name: 'Basic Puja', audience: 'For individuals', priceInr: startingPriceInr, duration: '2 hours', maxParticipants: 2, samagriIncluded: true, onlineSupport: true, recordingIncluded: false, inclusions: ['1 pandit', 'Essential samagri', 'Sankalp'] },
        { id: 'standard', name: 'Standard Puja', audience: 'For families', priceInr: Math.round((startingPriceInr * 1.6) / 100) * 100, duration: '2 hours', maxParticipants: 5, samagriIncluded: true, onlineSupport: true, recordingIncluded: true, inclusions: ['2 pandits', 'Full samagri & havan', 'Live video & photos'] },
      ],
      faqs: [],
      timeSlots: ['06:30 AM', '08:30 AM', '10:30 AM', '02:00 PM', '04:30 PM'],
      maxBookingsPerSlot: 3,
      requiredFields: ['firstName', 'lastName', 'gotra', 'mobile'],
      featured: Boolean(req.body?.featured),
      published: req.body?.published !== false,
      popularity: 50,
      seoTitle: `${name} in Ujjain — Mahakal Seva`,
      seoDescription: sanitizeText(req.body?.shortIntro, 200) || name,
      relatedSlugs: ['mangal-dosh-puja', 'rudrabhishek'],
      createdAt: new Date().toISOString(),
    };
    db.pujas.unshift(newPuja);
    cacheInvalidate();
    logAudit(req.auth!.email, 'PUJA_CREATE', slug, name);
    saveDb();
    res.status(201).json(newPuja);
  });

  app.put('/api/v1/admin/pujas/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const puja = db.pujas.find((p) => p.id === req.params.id);
    if (!puja) {
      res.status(404).json({ error: 'Puja not found.' });
      return;
    }
    if (req.body?.name) puja.name = sanitizeText(req.body.name, 100);
    if (req.body?.shortIntro !== undefined) puja.shortIntro = sanitizeText(req.body.shortIntro, 300);
    if (req.body?.description !== undefined) puja.description = sanitizeText(req.body.description, 2000);
    if (req.body?.categorySlug) puja.categorySlug = sanitizeText(req.body.categorySlug, 60);
    if (req.body?.duration) puja.duration = sanitizeText(req.body.duration, 60);
    if (req.body?.onlineAvailable !== undefined) puja.onlineAvailable = Boolean(req.body.onlineAvailable);
    if (req.body?.offlineAvailable !== undefined) puja.offlineAvailable = Boolean(req.body.offlineAvailable);
    if (req.body?.featured !== undefined) puja.featured = Boolean(req.body.featured);
    if (req.body?.published !== undefined) puja.published = Boolean(req.body.published);
    if (req.body?.startingPriceInr !== undefined) {
      const price = Math.max(100, Number(req.body.startingPriceInr));
      puja.startingPriceInr = price;
      if (puja.packages[0]) puja.packages[0].priceInr = price;
    }
    cacheInvalidate();
    logAudit(req.auth!.email, 'PUJA_UPDATE', puja.slug, puja.name);
    saveDb();
    res.json(puja);
  });

  app.delete('/api/v1/admin/pujas/:id', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const idx = db.pujas.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Puja not found.' });
      return;
    }
    const [removed] = db.pujas.splice(idx, 1);
    cacheInvalidate();
    logAudit(req.auth!.email, 'PUJA_DELETE', removed.slug, removed.name);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Pandit CRUD
  app.get('/api/v1/admin/pandits', requireAdmin, (_req, res) => res.json(getDb().pandits));

  app.post('/api/v1/admin/pandits', requireAdmin, (req: AuthedRequest, res) => {
    const fullName = sanitizeText(req.body?.fullName, 100);
    if (!fullName) {
      res.status(400).json({ error: 'Pandit full name is required.' });
      return;
    }
    const pandit: Pandit = {
      id: generateId('pandit'),
      fullName,
      title: sanitizeText(req.body?.title, 80) || 'Vedic Scholar',
      avatarUrl: '/src/assets/images/puja_live_online_1798178020864.jpg',
      mobile: sanitizeText(req.body?.mobile, 20),
      email: sanitizeText(req.body?.email, 120),
      experienceYears: Math.max(1, Number(req.body?.experienceYears || 5)),
      specializations: Array.isArray(req.body?.specializations)
        ? req.body.specializations.map((s: unknown) => sanitizeText(s, 60)).filter(Boolean)
        : String(req.body?.specializations || '').split(',').map((s) => s.trim()).filter(Boolean),
      languages: Array.isArray(req.body?.languages)
        ? req.body.languages.map((s: unknown) => sanitizeText(s, 40)).filter(Boolean)
        : String(req.body?.languages || 'Hindi, Sanskrit').split(',').map((s) => s.trim()).filter(Boolean),
      bio: sanitizeText(req.body?.bio, 600) || 'Experienced Vedic pandit based in Ujjain.',
      serviceAreas: ['Ujjain', 'Live Video'],
      availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      verified: true,
      active: true,
      completedCount: 0,
    };
    const db = getDb();
    db.pandits.unshift(pandit);
    logAudit(req.auth!.email, 'PANDIT_CREATE', pandit.id, pandit.fullName);
    saveDb();
    res.status(201).json(pandit);
  });

  app.delete('/api/v1/admin/pandits/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.pandits = db.pandits.filter((p) => p.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Festival / Muhurat Calendar CRUD
  app.post('/api/v1/admin/calendar', requireAdmin, (req: AuthedRequest, res) => {
    const title = sanitizeText(req.body?.title, 120);
    const date = sanitizeText(req.body?.date, 20);
    if (!title || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      res.status(400).json({ error: 'Title and valid date (YYYY-MM-DD) are required.' });
      return;
    }
    const event: FestivalEvent = {
      id: generateId('fest'),
      title,
      date,
      tithi: sanitizeText(req.body?.tithi, 80) || 'Auspicious Tithi',
      muhuratWindow: sanitizeText(req.body?.muhuratWindow, 100) || '06:30 AM – 11:00 AM IST',
      description: sanitizeText(req.body?.description, 500),
      recommendedPujaSlugs: String(req.body?.recommendedPujaSlugs || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      bookingOpen: req.body?.bookingOpen !== false,
      category: (['Festival', 'Muhurat', 'Ekadashi', 'Amavasya', 'Purnima'].includes(req.body?.category)
        ? req.body.category
        : 'Festival') as FestivalEvent['category'],
      verified: true,
    };
    const db = getDb();
    db.festivals.push(event);
    logAudit(req.auth!.email, 'CALENDAR_ADD', event.date, event.title);
    saveDb();
    res.status(201).json(event);
  });

  app.delete('/api/v1/admin/calendar/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.festivals = db.festivals.filter((f) => f.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Coupons
  app.get('/api/v1/admin/coupons', requireAdmin, (_req, res) => res.json(getDb().coupons));
  app.post('/api/v1/admin/coupons', requireAdmin, (req, res) => {
    const code = sanitizeText(req.body?.code, 30).toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!code) {
      res.status(400).json({ error: 'Valid alphanumeric coupon code required.' });
      return;
    }
    const db = getDb();
    const coupon = {
      id: generateId('cpn'),
      code,
      type: (req.body?.type === 'fixed' ? 'fixed' : 'percent') as 'percent' | 'fixed',
      value: Math.max(1, Number(req.body?.value || 10)),
      minBookingInr: Math.max(0, Number(req.body?.minBookingInr || 0)),
      maxDiscountInr: Math.max(1, Number(req.body?.maxDiscountInr || 1000)),
      modeRestriction: (['all', 'online', 'offline'].includes(req.body?.modeRestriction)
        ? req.body.modeRestriction
        : 'all') as 'all' | 'online' | 'offline',
      expiresAt: sanitizeText(req.body?.expiresAt, 20) || '2027-12-31',
      usageLimit: Math.max(1, Number(req.body?.usageLimit || 100)),
      usedCount: 0,
      active: true,
    };
    db.coupons.unshift(coupon);
    saveDb();
    res.status(201).json(coupon);
  });
  app.delete('/api/v1/admin/coupons/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.coupons = db.coupons.filter((c) => c.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Gallery
  app.post('/api/v1/admin/gallery', requireAdmin, (req, res) => {
    const title = sanitizeText(req.body?.title, 100);
    const url = sanitizeText(req.body?.url, 400);
    if (!title || !url || !isSafeHttpUrl(url)) {
      res.status(400).json({ error: 'Title and valid URL are required.' });
      return;
    }
    const item: GalleryItem = {
      id: generateId('gal'),
      title,
      category: (['Puja Photos', 'Temple Photos', 'Ritual Photos', 'Pandit Photos', 'Event Photos'].includes(req.body?.category)
        ? req.body.category
        : 'Puja Photos') as GalleryItem['category'],
      mediaType: req.body?.mediaType === 'video' ? 'video' : 'photo',
      url,
      caption: sanitizeText(req.body?.caption, 300),
      createdAt: new Date().toISOString(),
    };
    getDb().gallery.unshift(item);
    saveDb();
    res.status(201).json(item);
  });
  app.delete('/api/v1/admin/gallery/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.gallery = db.gallery.filter((g) => g.id !== req.params.id);
    saveDb();
    res.json({ ok: true });
  });

  // Admin Users, Payments, Inquiries, Testimonials, Support, Settings, Audit
  app.get('/api/v1/admin/users', requireAdmin, (_req, res) => res.json(getDb().users.map(toSafeUser)));
  app.patch('/api/v1/admin/users/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.params.id);
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }
    if (req.body?.active !== undefined) user.active = Boolean(req.body.active);
    saveDb();
    res.json(toSafeUser(user));
  });

  app.get('/api/v1/admin/payments', requireAdmin, (_req, res) => res.json(getDb().payments));
  app.post('/api/v1/admin/payments/:id/refund', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const payment = db.payments.find((p) => p.id === req.params.id);
    if (!payment) {
      res.status(404).json({ error: 'Payment not found.' });
      return;
    }
    const reason = sanitizeText(req.body?.reason, 300) || 'Refund approved by admin';
    const now = new Date().toISOString();
    payment.status = 'refunded';
    payment.refundReason = reason;
    payment.refundedAt = now;
    const booking = db.bookings.find((b) => b.id === payment.bookingId);
    if (booking) {
      booking.paymentStatus = 'refunded';
      booking.status = 'Refunded';
      booking.updatedAt = now;
      booking.statusHistory.push({ status: 'Refunded', note: reason, actor: req.auth!.email, timestamp: now });
      pushNotification(booking.userId, `Refund Processed: ${booking.bookingRef}`, reason, '/user/dashboard');
    }
    logAudit(req.auth!.email, 'REFUND', payment.bookingRef, reason);
    saveDb();
    res.json({ payment, booking });
  });

  app.get('/api/v1/admin/contacts', requireAdmin, (_req, res) => res.json(getDb().contacts));
  app.patch('/api/v1/admin/contacts/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const inq = db.contacts.find((c) => c.id === req.params.id);
    if (!inq) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    if (req.body?.status) inq.status = sanitizeText(req.body.status, 30) as typeof inq.status;
    if (req.body?.internalNotes !== undefined) inq.internalNotes = sanitizeText(req.body.internalNotes, 600);
    saveDb();
    res.json(inq);
  });

  app.get('/api/v1/admin/testimonials', requireAdmin, (_req, res) => res.json(getDb().testimonials));
  app.patch('/api/v1/admin/testimonials/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const item = db.testimonials.find((t) => t.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Testimonial not found.' });
      return;
    }
    item.approved = Boolean(req.body?.approved);
    saveDb();
    res.json(item);
  });

  app.get('/api/v1/admin/support', requireAdmin, (_req, res) => res.json(getDb().supportTickets));
  app.patch('/api/v1/admin/support/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const tkt = db.supportTickets.find((t) => t.id === req.params.id);
    if (!tkt) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    if (req.body?.status) tkt.status = sanitizeText(req.body.status, 30) as typeof tkt.status;
    tkt.updatedAt = new Date().toISOString();
    saveDb();
    res.json(tkt);
  });

  app.put('/api/v1/admin/settings', requireAdmin, (req: AuthedRequest, res) => {
    const db = getDb();
    const allowed: (keyof typeof db.settings)[] = [
      'heroTitle',
      'heroSubtitle',
      'aboutMission',
      'aboutVision',
      'aboutPhilosophy',
      'phone',
      'whatsapp',
      'email',
      'address',
      'serviceHours',
      'disclaimer',
    ];
    for (const key of allowed) {
      if (typeof req.body?.[key] === 'string') {
        (db.settings[key] as string) = sanitizeText(req.body[key], 1000);
      }
    }
    if (req.body?.advancePercent !== undefined) {
      db.settings.advancePercent = Math.min(100, Math.max(10, Number(req.body.advancePercent)));
    }
    if (req.body?.cancellationHours !== undefined) {
      db.settings.cancellationHours = Math.max(0, Number(req.body.cancellationHours));
    }
    cacheInvalidate();
    logAudit(req.auth!.email, 'SETTINGS_UPDATE', 'SiteSettings', 'Updated CMS & booking settings');
    saveDb();
    res.json(db.settings);
  });

  app.get('/api/v1/admin/audit-logs', requireAdmin, (_req, res) => res.json(getDb().auditLogs));

  // Unhandled API 404
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Safe global error handler (no stack trace leakage)
  app.use((err: Error & { status?: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
    if (status >= 500) {
      console.error('Unhandled backend error:', err.message);
    }
    res.status(status).json({ error: status >= 500 ? 'Internal server error.' : err.message });
  });

  return app;
}

  