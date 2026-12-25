import fs from 'fs';
import path from 'path';
import type { DatabaseSchema, SafeUser, User } from '../types/index';
import { createSeedDatabase } from '../seeders/catalogSeeder';
import { ENV } from './env';

const DATA_DIR = ENV.DATA_DIR;
const DB_FILE = path.join(DATA_DIR, 'ujjain-puja-db.json');

let dbInstance: DatabaseSchema | null = null;

// Redis-compatible TTL cache layer
interface CacheEntry {
  value: unknown;
  expiresAt: number;
}
const cacheStore = new Map<string, CacheEntry>();

export function cacheGet<T>(key: string): T | null {
  const entry = cacheStore.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cacheStore.delete(key);
    return null;
  }
  return entry.value as T;
}

export function cacheSet(key: string, value: unknown, ttlMs = 30_000): void {
  cacheStore.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function cacheInvalidate(prefix = ''): void {
  if (!prefix) {
    cacheStore.clear();
    return;
  }
  for (const key of cacheStore.keys()) {
    if (key.startsWith(prefix)) cacheStore.delete(key);
  }
}

export function getDb(): DatabaseSchema {
  if (dbInstance) return dbInstance;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      dbInstance = JSON.parse(raw) as DatabaseSchema;
      return dbInstance;
    }
  } catch (err) {
    console.warn('Database read failed, initializing fresh seed:', err);
  }
  dbInstance = createSeedDatabase();
  saveDb();
  return dbInstance;
}

export function saveDb(): void {
  if (!dbInstance) return;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(dbInstance, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.error('Failed to persist database:', err);
  }
}

export function toSafeUser(user: User): SafeUser {
  const { passwordHash: _ph, failedLogins: _fl, lockedUntil: _lu, ...safe } = user;
  return safe;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function generateBookingRef(db: DatabaseSchema): string {
  const year = new Date().getFullYear();
  const nextSeq = 1001 + db.bookings.length + Math.floor(Math.random() * 5);
  let ref = `MKS-${year}-${nextSeq}`;
  while (db.bookings.some((b) => b.bookingRef === ref)) {
    ref = `MKS-${year}-${nextSeq + Math.floor(Math.random() * 900 + 10)}`;
  }
  return ref;
}

export function logAudit(actor: string, action: string, target: string, detail: string): void {
  const db = getDb();
  db.auditLogs.unshift({
    id: generateId('log'),
    actor,
    action,
    target,
    detail,
    timestamp: new Date().toISOString(),
  });
  if (db.auditLogs.length > 250) {
    db.auditLogs = db.auditLogs.slice(0, 250);
  }
}

export function pushNotification(userId: string, title: string, body: string, link?: string): void {
  const db = getDb();
  db.notifications.unshift({
    id: generateId('ntf'),
    userId,
    title,
    body,
    link,
    read: false,
    createdAt: new Date().toISOString(),
  });
  if (db.notifications.length > 500) {
    db.notifications = db.notifications.slice(0, 500);
  }
}

export function countBookedSlots(pujaId: string, date: string, timeSlot: string): number {
  const db = getDb();
  const activeStatuses = new Set(['Pending', 'Awaiting Payment', 'Confirmed', 'Pandit Assigned', 'Scheduled', 'In Progress']);
  return db.bookings.filter(
    (b) => b.pujaId === pujaId && b.date === date && b.timeSlot === timeSlot && activeStatuses.has(b.status)
  ).length;
}
