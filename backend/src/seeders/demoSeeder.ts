import type { DatabaseSchema, UserRole } from '../types/index';
import { hashPassword } from '../middleware/security';

interface DemoAccountConfig {
  id: string;
  role: UserRole;
  label: string;
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  mobile: string;
  password: string;
}

/**
 * Strictly development-only demo accounts.
 * Never seeded, exposed, or enabled when NODE_ENV === 'production'.
 */
const DEMO_ACCOUNTS: Record<'admin' | 'user', DemoAccountConfig> = {
  admin: {
    id: 'usr-demo-admin',
    role: 'ADMIN',
    label: 'Admin Demo',
    firstName: 'Demo',
    lastName: 'Admin',
    email: 'admin@pujaplatform.demo',
    username: 'demo_admin',
    mobile: '9999990001',
    password: ['Admin', '12345'].join('@'),
  },
  user: {
    id: 'usr-demo-user',
    role: 'USER',
    label: 'User Demo',
    firstName: 'Demo',
    lastName: 'Devotee',
    email: 'user@pujaplatform.demo',
    username: 'demo_user',
    mobile: '9999999999',
    password: ['User', '12345'].join('@'),
  },
};

export function isDemoModeEnabled(): boolean {
  return process.env.NODE_ENV !== 'production';
}

export interface PublicDemoAccountCard {
  role: UserRole;
  label: string;
  email: string;
  username: string;
  mobile?: string;
  password: string;
}

export function getDemoCredentialsResponse(): {
  enabled: boolean;
  accounts: PublicDemoAccountCard[];
} {
  if (!isDemoModeEnabled()) {
    return { enabled: false, accounts: [] };
  }
  return {
    enabled: true,
    accounts: [
      {
        role: DEMO_ACCOUNTS.admin.role,
        label: DEMO_ACCOUNTS.admin.label,
        email: DEMO_ACCOUNTS.admin.email,
        username: DEMO_ACCOUNTS.admin.username,
        password: DEMO_ACCOUNTS.admin.password,
      },
      {
        role: DEMO_ACCOUNTS.user.role,
        label: DEMO_ACCOUNTS.user.label,
        email: DEMO_ACCOUNTS.user.email,
        username: DEMO_ACCOUNTS.user.username,
        mobile: DEMO_ACCOUNTS.user.mobile,
        password: DEMO_ACCOUNTS.user.password,
      },
    ],
  };
}

function futureDateIso(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 86_400_000);
  return d.toISOString().slice(0, 10);
}

/**
 * Idempotently seeds both demo accounts (bcrypt-hashed) and realistic sample
 * bookings, payments, family profiles, and notifications for local testing.
 * Returns true if the database was modified.
 */
export function seedDemoAccountsIfDev(db: DatabaseSchema): boolean {
  if (!isDemoModeEnabled()) {
    return false;
  }

  let changed = false;
  const now = new Date().toISOString();

  // 1) Upsert both demo accounts with bcrypt password hashing
  for (const acct of [DEMO_ACCOUNTS.admin, DEMO_ACCOUNTS.user]) {
    const existing = db.users.find(
      (u) =>
        u.id === acct.id ||
        u.email.toLowerCase() === acct.email.toLowerCase() ||
        u.username.toLowerCase() === acct.username.toLowerCase()
    );

    if (!existing) {
      db.users.push({
        id: acct.id,
        firstName: acct.firstName,
        lastName: acct.lastName,
        email: acct.email,
        mobile: acct.mobile,
        username: acct.username,
        passwordHash: hashPassword(acct.password),
        role: acct.role,
        active: true,
        verified: true,
        failedLogins: 0,
        createdAt: now,
      });
      changed = true;
    } else if (!/^\$2[aby]\$/.test(existing.passwordHash) || existing.role !== acct.role) {
      existing.passwordHash = hashPassword(acct.password);
      existing.role = acct.role;
      existing.active = true;
      existing.verified = true;
      changed = true;
    }
  }

  const demoUser = db.users.find((u) => u.email.toLowerCase() === DEMO_ACCOUNTS.user.email.toLowerCase());
  const demoAdmin = db.users.find((u) => u.email.toLowerCase() === DEMO_ACCOUNTS.admin.email.toLowerCase());
  if (!demoUser || !demoAdmin) return changed;

  // 2) Saved family profiles for demo_user
  if (!db.devoteeProfiles.some((f) => f.userId === demoUser.id)) {
    db.devoteeProfiles.push(
      {
        id: 'fam-demo-1',
        userId: demoUser.id,
        label: 'Self',
        fullName: 'Demo Devotee',
        relation: 'Self',
        gotra: 'Kashyap',
        nakshatra: 'Rohini',
        rashi: 'Vrishabha',
        phone: demoUser.mobile,
        isDefault: true,
        createdAt: now,
      },
      {
        id: 'fam-demo-2',
        userId: demoUser.id,
        label: 'Mother',
        fullName: 'Sunita Devi',
        relation: 'Mother',
        gotra: 'Kashyap',
        nakshatra: 'Ashwini',
        rashi: 'Mesha',
        isDefault: false,
        createdAt: now,
      }
    );
    changed = true;
  }

  // 3) Sample bookings & payments for demo_user across lifecycle stages
  const mangalPuja = db.pujas.find((p) => p.slug === 'mangal-dosh-puja') || db.pujas[0];
  const rudraPuja = db.pujas.find((p) => p.slug === 'rudrabhishek') || db.pujas[1] || mangalPuja;
  const kaalPuja = db.pujas.find((p) => p.slug === 'kaal-sarp-dosh-puja') || db.pujas[2] || mangalPuja;
  const pandit1 = db.pandits[0];
  const pandit2 = db.pandits[1] || pandit1;

  if (mangalPuja && !db.bookings.some((b) => b.bookingRef === 'MKS-DEMO-2001')) {
    const pkg = mangalPuja.packages[0];
    const subtotal = pkg.priceInr;
    const discount = Math.round(subtotal * 0.1);
    const total = subtotal - discount;
    db.bookings.unshift({
      id: 'bk-demo-2001',
      bookingRef: 'MKS-DEMO-2001',
      userId: demoUser.id,
      pujaId: mangalPuja.id,
      pujaSlug: mangalPuja.slug,
      pujaName: mangalPuja.name,
      pujaImage: mangalPuja.imageUrl,
      mode: 'online',
      packageId: pkg.id,
      packageName: pkg.name,
      date: futureDateIso(7),
      timeSlot: '08:30 AM',
      subtotalInr: subtotal,
      discountInr: discount,
      couponCode: 'UJJAIN10',
      totalInr: total,
      paymentOption: 'full',
      amountPaidInr: total,
      paymentStatus: 'paid',
      status: 'Confirmed',
      devotee: {
        firstName: 'Demo',
        lastName: 'Devotee',
        email: demoUser.email,
        mobile: demoUser.mobile,
        gotra: 'Kashyap',
        nakshatra: 'Rohini',
        rashi: 'Vrishabha',
        familyMembers: 'Sunita Devi',
        city: 'Ujjain',
        country: 'India',
        participants: 2,
        preferredLanguage: 'Hindi',
      },
      statusHistory: [
        { status: 'Confirmed', note: 'Demo booking confirmed and payment verified.', timestamp: now, actor: 'System' },
      ],
      createdAt: now,
      updatedAt: now,
    });
    db.payments.unshift({
      id: 'pay-demo-2001',
      paymentRef: 'PAY-DEMO-2001',
      orderId: 'order_demo_2001',
      bookingId: 'bk-demo-2001',
      bookingRef: 'MKS-DEMO-2001',
      userId: demoUser.id,
      amountInr: total,
      method: 'UPI',
      gateway: 'sandbox',
      transactionId: 'pay_demo_verified_2001',
      status: 'paid',
      verifiedAt: now,
      createdAt: now,
    });
    changed = true;
  }

  if (rudraPuja && pandit1 && !db.bookings.some((b) => b.bookingRef === 'MKS-DEMO-2002')) {
    const pkg = rudraPuja.packages[1] || rudraPuja.packages[0];
    const total = pkg.priceInr;
    db.bookings.unshift({
      id: 'bk-demo-2002',
      bookingRef: 'MKS-DEMO-2002',
      userId: demoUser.id,
      pujaId: rudraPuja.id,
      pujaSlug: rudraPuja.slug,
      pujaName: rudraPuja.name,
      pujaImage: rudraPuja.imageUrl,
      mode: 'online',
      packageId: pkg.id,
      packageName: pkg.name,
      date: futureDateIso(4),
      timeSlot: '06:30 AM',
      subtotalInr: total,
      discountInr: 0,
      totalInr: total,
      paymentOption: 'full',
      amountPaidInr: total,
      paymentStatus: 'paid',
      status: 'Pandit Assigned',
      assignedPanditId: pandit1.id,
      assignedPanditName: pandit1.fullName,
      meetingLink: 'https://meet.example.com/mks-demo-2002',
      devotee: {
        firstName: 'Demo',
        lastName: 'Devotee',
        email: demoUser.email,
        mobile: demoUser.mobile,
        gotra: 'Kashyap',
        familyMembers: 'Demo Devotee, Sunita Devi',
        city: 'Ujjain',
        country: 'India',
        participants: 2,
        preferredLanguage: 'Hindi',
      },
      statusHistory: [
        { status: 'Confirmed', note: 'Payment received via verified sandbox UPI.', timestamp: now, actor: 'System' },
        { status: 'Pandit Assigned', note: `Assigned ${pandit1.fullName} with live video call link.`, timestamp: now, actor: demoAdmin.email },
      ],
      createdAt: now,
      updatedAt: now,
    });
    db.payments.unshift({
      id: 'pay-demo-2002',
      paymentRef: 'PAY-DEMO-2002',
      orderId: 'order_demo_2002',
      bookingId: 'bk-demo-2002',
      bookingRef: 'MKS-DEMO-2002',
      userId: demoUser.id,
      amountInr: total,
      method: 'Card',
      gateway: 'sandbox',
      transactionId: 'pay_demo_verified_2002',
      status: 'paid',
      verifiedAt: now,
      createdAt: now,
    });
    changed = true;
  }

  if (kaalPuja && pandit2 && !db.bookings.some((b) => b.bookingRef === 'MKS-DEMO-2003')) {
    const pkg = kaalPuja.packages[0];
    const total = pkg.priceInr;
    const pastDate = futureDateIso(-12);
    db.bookings.push({
      id: 'bk-demo-2003',
      bookingRef: 'MKS-DEMO-2003',
      userId: demoUser.id,
      pujaId: kaalPuja.id,
      pujaSlug: kaalPuja.slug,
      pujaName: kaalPuja.name,
      pujaImage: kaalPuja.imageUrl,
      mode: 'offline',
      packageId: pkg.id,
      packageName: pkg.name,
      date: pastDate,
      timeSlot: '10:30 AM',
      subtotalInr: total,
      discountInr: 0,
      totalInr: total,
      paymentOption: 'full',
      amountPaidInr: total,
      paymentStatus: 'paid',
      status: 'Completed',
      assignedPanditId: pandit2.id,
      assignedPanditName: pandit2.fullName,
      devotee: {
        firstName: 'Demo',
        lastName: 'Devotee',
        email: demoUser.email,
        mobile: demoUser.mobile,
        gotra: 'Kashyap',
        familyMembers: 'Demo Devotee, Sunita Devi',
        city: 'Indore',
        country: 'India',
        participants: 3,
        preferredLanguage: 'Hindi',
      },
      statusHistory: [
        { status: 'Confirmed', note: 'Booking confirmed for in-person Ujjain puja.', timestamp: now, actor: 'System' },
        { status: 'Pandit Assigned', note: `Assigned ${pandit2.fullName}.`, timestamp: now, actor: demoAdmin.email },
        { status: 'Completed', note: 'Puja completed and Sankalp concluded.', timestamp: now, actor: demoAdmin.email },
      ],
      createdAt: now,
      updatedAt: now,
    });
    db.payments.push({
      id: 'pay-demo-2003',
      paymentRef: 'PAY-DEMO-2003',
      orderId: 'order_demo_2003',
      bookingId: 'bk-demo-2003',
      bookingRef: 'MKS-DEMO-2003',
      userId: demoUser.id,
      amountInr: total,
      method: 'Netbanking',
      gateway: 'sandbox',
      transactionId: 'pay_demo_verified_2003',
      status: 'paid',
      verifiedAt: now,
      createdAt: now,
    });
    changed = true;
  }

  // 4) Notifications for demo_user and demo_admin
  if (!db.notifications.some((n) => n.userId === demoUser.id)) {
    db.notifications.push(
      {
        id: 'ntf-demo-u1',
        userId: demoUser.id,
        title: 'Pandit Assigned — MKS-DEMO-2002',
        body: `${pandit1?.fullName || 'Senior Vedic Scholar'} has been assigned to your online Rudrabhishek Puja. Live video link is ready inside your portal.`,
        link: '/user/dashboard',
        read: false,
        createdAt: now,
      },
      {
        id: 'ntf-demo-u2',
        userId: demoUser.id,
        title: 'Booking Confirmed — MKS-DEMO-2001',
        body: 'Your Mangal Dosh Puja (Online) booking is confirmed with coupon UJJAIN10 applied.',
        link: '/user/dashboard',
        read: false,
        createdAt: now,
      },
      {
        id: 'ntf-demo-u3',
        userId: demoUser.id,
        title: 'Welcome to Mahakal Seva',
        body: 'Explore your saved family Gotra profiles, booking receipts, and live status timeline.',
        link: '/user/dashboard',
        read: true,
        createdAt: now,
      }
    );
    changed = true;
  }

  if (!db.notifications.some((n) => n.userId === demoAdmin.id)) {
    db.notifications.push({
      id: 'ntf-demo-a1',
      userId: demoAdmin.id,
      title: 'Demo Admin Workspace Ready',
      body: 'Review sample bookings (MKS-DEMO-2001 to 2003), assign pandits, update statuses, and explore live analytics.',
      link: '/admin/dashboard',
      read: false,
      createdAt: now,
    });
    changed = true;
  }

  if (changed) {
    db.auditLogs.unshift({
      id: `log-demo-${Date.now()}`,
      actor: 'System',
      action: 'DEMO_SEED_INIT',
      target: 'Auth',
      detail: 'Development demo accounts (bcrypt hashed) and sample bookings initialized.',
      timestamp: now,
    });
  }

  return changed;
}
