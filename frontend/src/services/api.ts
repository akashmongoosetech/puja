import type {
  SafeUser,
  Puja,
  PujaCategory,
  Pandit,
  FestivalEvent,
  GalleryItem,
  Testimonial,
  FaqItem,
  SiteSettings,
  Booking,
  PaymentRecord,
  DevoteeProfile,
  NotificationItem,
  SupportTicket,
  ContactInquiry,
  Coupon,
  AuditLog,
} from '../types/models';

export type {
  SafeUser,
  Puja,
  PujaCategory,
  Pandit,
  FestivalEvent,
  GalleryItem,
  Testimonial,
  FaqItem,
  SiteSettings,
  Booking,
  PaymentRecord,
  DevoteeProfile,
  NotificationItem,
  SupportTicket,
  ContactInquiry,
  Coupon,
  AuditLog,
};

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

export function resolveApiUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
}

let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (inMemoryToken) {
    headers['Authorization'] = `Bearer ${inMemoryToken}`;
  }
  const res = await fetch(resolveApiUrl(path), { ...options, headers });
  const text = await res.text();
  let data: unknown = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!res.ok) {
    const errMsg =
      data && typeof data === 'object' && 'error' in data && typeof (data as { error: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

export async function apiDownloadCsv(path: string, filename: string): Promise<void> {
  const headers: Record<string, string> = {};
  if (inMemoryToken) headers['Authorization'] = `Bearer ${inMemoryToken}`;
  const res = await fetch(resolveApiUrl(path), { headers });
  if (!res.ok) throw new Error('Export failed.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
