export type UserRole = 'USER' | 'ADMIN';

export type BookingMode = 'online' | 'offline';

export type BookingStatus =
  | 'Pending'
  | 'Awaiting Payment'
  | 'Confirmed'
  | 'Pandit Assigned'
  | 'Scheduled'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'
  | 'Rejected'
  | 'Refund Requested'
  | 'Refunded';

export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refund_requested' | 'refunded';

export interface User {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  username: string;
  passwordHash: string;
  role: UserRole;
  avatarUrl?: string;
  active: boolean;
  verified: boolean;
  failedLogins: number;
  lockedUntil?: string;
  createdAt: string;
}

export interface SafeUser {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  mobile: string;
  username: string;
  role: UserRole;
  avatarUrl?: string;
  active: boolean;
  verified: boolean;
  createdAt: string;
}

export interface DevoteeProfile {
  id: string;
  userId: string;
  label: string;
  fullName: string;
  relation: string;
  gotra: string;
  nakshatra?: string;
  rashi?: string;
  dob?: string;
  phone?: string;
  isDefault: boolean;
  createdAt: string;
}

export interface PujaCategory {
  id: string;
  slug: string;
  name: string;
  hindiName?: string;
  description: string;
  displayOrder: number;
}

export interface PujaPackage {
  id: string;
  name: string;
  audience: string;
  priceInr: number;
  duration: string;
  maxParticipants: number;
  samagriIncluded: boolean;
  onlineSupport: boolean;
  recordingIncluded: boolean;
  inclusions: string[];
}

export interface PujaFaq {
  question: string;
  answer: string;
}

export interface Puja {
  id: string;
  slug: string;
  name: string;
  hindiName?: string;
  categorySlug: string;
  shortIntro: string;
  description: string;
  significance: string;
  purpose: string;
  whoCanPerform: string;
  traditionalBenefits: string[];
  samagri: string[];
  procedure: string[];
  duration: string;
  imageUrl: string;
  onlineAvailable: boolean;
  offlineAvailable: boolean;
  liveVideoSupported: boolean;
  venueInfo: string;
  disclaimer?: string;
  startingPriceInr: number;
  packages: PujaPackage[];
  faqs: PujaFaq[];
  timeSlots: string[];
  maxBookingsPerSlot: number;
  requiredFields: string[];
  featured: boolean;
  published: boolean;
  popularity: number;
  seoTitle: string;
  seoDescription: string;
  relatedSlugs: string[];
  createdAt: string;
}

export interface StatusHistoryEntry {
  status: BookingStatus;
  note: string;
  actor: string;
  timestamp: string;
}

export interface BookingDevoteeInfo {
  firstName: string;
  lastName: string;
  mobile: string;
  email: string;
  gotra: string;
  nakshatra?: string;
  rashi?: string;
  dob?: string;
  familyMembers: string;
  city: string;
  country: string;
  participants: number;
  preferredLanguage: string;
  specialInstructions?: string;
}

export interface Booking {
  id: string;
  bookingRef: string;
  userId: string;
  pujaId: string;
  pujaSlug: string;
  pujaName: string;
  pujaImage: string;
  mode: BookingMode;
  packageId: string;
  packageName: string;
  date: string; // YYYY-MM-DD (Asia/Kolkata)
  timeSlot: string;
  devotee: BookingDevoteeInfo;
  subtotalInr: number;
  discountInr: number;
  totalInr: number;
  amountPaidInr: number;
  couponCode?: string;
  paymentOption: 'full' | 'advance';
  paymentStatus: PaymentStatus;
  status: BookingStatus;
  assignedPanditId?: string;
  assignedPanditName?: string;
  meetingLink?: string;
  meetingPasscode?: string;
  venueAddress?: string;
  customerNotes?: string;
  internalNotes?: string;
  rescheduleRequest?: {
    requestedDate: string;
    requestedSlot: string;
    reason: string;
    status: 'pending' | 'approved' | 'rejected';
    requestedAt: string;
  };
  statusHistory: StatusHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  paymentRef: string;
  orderId: string;
  bookingId: string;
  bookingRef: string;
  userId: string;
  amountInr: number;
  method: string;
  gateway: 'razorpay' | 'sandbox';
  transactionId?: string;
  status: PaymentStatus;
  verifiedAt?: string;
  refundReason?: string;
  refundedAt?: string;
  createdAt: string;
}

export interface Pandit {
  id: string;
  fullName: string;
  title: string;
  avatarUrl: string;
  mobile: string;
  email: string;
  experienceYears: number;
  specializations: string[];
  languages: string[];
  bio: string;
  serviceAreas: string[];
  availableDays: string[];
  verified: boolean;
  active: boolean;
  completedCount: number;
}

export interface FestivalEvent {
  id: string;
  title: string;
  date: string;
  tithi: string;
  muhuratWindow: string;
  description: string;
  recommendedPujaSlugs: string[];
  bookingOpen: boolean;
  category: 'Festival' | 'Muhurat' | 'Ekadashi' | 'Amavasya' | 'Purnima';
  verified: boolean;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: 'Puja Photos' | 'Temple Photos' | 'Ritual Photos' | 'Pandit Photos' | 'Event Photos';
  mediaType: 'photo' | 'video';
  url: string;
  caption: string;
  createdAt: string;
}

export interface Testimonial {
  id: string;
  userId?: string;
  name: string;
  city: string;
  pujaName: string;
  rating: number;
  comment: string;
  approved: boolean;
  createdAt: string;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minBookingInr: number;
  maxDiscountInr: number;
  modeRestriction: 'all' | 'online' | 'offline';
  expiresAt: string;
  usageLimit: number;
  usedCount: number;
  active: boolean;
}

export interface ContactInquiry {
  id: string;
  name: string;
  email: string;
  mobile: string;
  subject: string;
  message: string;
  preferredContact: 'email' | 'phone' | 'whatsapp';
  status: 'New' | 'In Progress' | 'Contacted' | 'Converted' | 'Closed' | 'Spam';
  internalNotes?: string;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  senderRole: 'USER' | 'ADMIN';
  senderName: string;
  text: string;
  timestamp: string;
}

export interface SupportTicket {
  id: string;
  ticketRef: string;
  userId: string;
  userEmail: string;
  bookingRef?: string;
  category: string;
  priority: 'Low' | 'Normal' | 'Urgent';
  subject: string;
  status: 'Open' | 'In Progress' | 'Resolved' | 'Closed';
  messages: SupportMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  body: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
  timestamp: string;
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  aboutMission: string;
  aboutVision: string;
  aboutPhilosophy: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  serviceHours: string;
  advancePercent: number;
  cancellationHours: number;
  maintenanceMode: boolean;
  disclaimer: string;
}

export interface DatabaseSchema {
  adminConfig: {
    email: string;
    passwordHash: string;
    claimedAt: string;
  } | null;
  users: User[];
  devoteeProfiles: DevoteeProfile[];
  wishlists: Record<string, string[]>;
  categories: PujaCategory[];
  pujas: Puja[];
  bookings: Booking[];
  payments: PaymentRecord[];
  pandits: Pandit[];
  festivals: FestivalEvent[];
  gallery: GalleryItem[];
  testimonials: Testimonial[];
  faqs: FaqItem[];
  coupons: Coupon[];
  contacts: ContactInquiry[];
  supportTickets: SupportTicket[];
  notifications: NotificationItem[];
  newsletter: NewsletterSubscriber[];
  auditLogs: AuditLog[];
  settings: SiteSettings;
}
