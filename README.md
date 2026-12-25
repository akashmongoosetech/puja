# Mahakal Seva — Ujjain Puja Booking Platform

Strictly separated **frontend (`frontend/`)** and **backend (`backend/`)** architecture for booking authentic online and in-person Vedic pujas in Ujjain, complete with live booking tracking, pandit assignment, family Gotra profiles, festival/muhurat calendar, devotee & admin portals, and a grounded multilingual Gemini Puja Guide.

> **Affiliation Notice:** Mahakal Seva is an independent private platform coordinating Vedic pandits for personal pujas in Ujjain. It is not officially affiliated with Shri Mahakaleshwar Temple Management Committee and does not guarantee Bhasma Aarti or VIP darshan tickets.

---

## Final Folder Structure

```text
.
├── frontend/                  # Independent React + Vite + Tailwind CSS v4 app
│   ├── public/                # Static public assets
│   ├── src/
│   │   ├── assets/images/     # Ujjain editorial photography
│   │   ├── components/        # Layout, PujaCard, PujaChatbot, BookingTimeline, SafeImage, SeoHead
│   │   ├── context/           # AuthContext (in-memory Bearer token, currency, language, wishlist)
│   │   ├── pages/             # 14 routed pages (public website, booking, user & admin portals)
│   │   ├── services/api.ts    # Centralized API client (VITE_API_BASE_URL + auth header)
│   │   ├── types/models.ts    # Decoupled frontend API types (zero backend imports)
│   │   ├── utils/             # Pure booking calculations & node:test unit tests
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   ├── index.html
│   ├── vite.config.ts
│   ├── tsconfig.json
│   ├── package.json           # Frontend-only dependencies
│   └── .env.example
├── backend/                   # Independent Node.js + Express backend API
│   ├── src/
│   │   ├── config/            # env.ts, database.ts (atomic JSON store + TTL cache)
│   │   ├── middleware/        # auth.ts (JWT/RBAC), security.ts (bcrypt, HMAC, rate limit, sanitize)
│   │   ├── seeders/           # catalogSeeder.ts (27 pujas), demoSeeder.ts (dev-only bcrypt accounts)
│   │   ├── services/          # eventsService.ts (SSE), pricingService.ts, geminiService.ts
│   │   ├── types/index.ts     # Backend domain & database schemas
│   │   ├── app.ts             # Express app factory (/api/v1/* routes, CORS allowlist, error handler)
│   │   └── server.ts          # Standalone HTTP server entry point (default port 5000)
│   ├── uploads/
│   ├── tsconfig.json
│   ├── package.json           # Backend-only dependencies
│   └── .env.example
├── data/                      # Runtime persistent JSON store (ujjain-puja-db.json)
├── server.ts                  # Thin root preview runner (mounts backend app + frontend Vite on :3000)
├── package.json               # Root workspace scripts (dev, build, lint, test)
├── tsconfig.json              # Root project references (frontend + backend)
├── vite.config.ts             # Delegates to frontend/vite.config.ts
└── README.md
```

---

## Architecture & Dependency Audit Summary

| Layer / Artifact | Current Location | Required Location | Status |
|---|---|---|---|
| React pages (14) | `frontend/src/pages/` | `frontend/` | PASS |
| React components & Layout | `frontend/src/components/` | `frontend/` | PASS |
| AuthContext & state | `frontend/src/context/` | `frontend/` | PASS |
| Frontend API client & types | `frontend/src/services/`, `frontend/src/types/` | `frontend/` | PASS |
| Images & static public assets | `frontend/src/assets/`, `frontend/public/` | `frontend/` | PASS |
| Express app, routes & error handling | `backend/src/app.ts` | `backend/` | PASS |
| Env & database config + TTL cache | `backend/src/config/` | `backend/` | PASS |
| Auth, RBAC, bcrypt, HMAC, rate limits | `backend/src/middleware/` | `backend/` | PASS |
| Gemini, SSE events & pricing services | `backend/src/services/` | `backend/` | PASS |
| Catalog & dev-only demo seeders | `backend/src/seeders/` | `backend/` | PASS |
| Cross-boundary imports | None verified | Zero allowed | PASS |

### Frontend → Backend Flow Map
- **Auth & Demo Accounts**: `LoginPage.tsx` / `RegisterPage.tsx` → `api.ts` → `/api/v1/auth/{login,register,admin/login,admin/setup,admin/status,demo-accounts,me}` → `middleware/auth.ts` + `middleware/security.ts` + `seeders/demoSeeder.ts`.
- **Catalog & Public Pages**: `HomePage`, `PujasPage`, `PujaDetailPage`, `CalendarPage`, `PanditsPage`, `GalleryPage`, `TestimonialsPage`, `ContactPage` → `/api/v1/{settings,categories,pujas,pandits,calendar,gallery,testimonials,faqs,contacts,newsletter,availability/:slug}`.
- **Booking & Verified Checkout**: `BookingPage.tsx` → `/api/v1/coupons/validate`, `/api/v1/bookings/order`, `/api/v1/bookings/:id/verify-payment` → server-side `pricingService.ts` + HMAC signature verification (`security.ts`).
- **Live Devotee Portal**: `UserDashboardPage.tsx` → `/api/v1/bookings/mine`, `/api/v1/payments/mine`, `/api/v1/users/family`, `/api/v1/users/wishlist`, `/api/v1/notifications`, `/api/v1/support`, SSE `/api/v1/events`.
- **Admin Dashboard**: `AdminDashboardPage.tsx` → `/api/v1/admin/*` (analytics, bookings CRUD + pandit assignment + live meeting links + CSV export, pujas, pandits, calendar, coupons, gallery, users, refunds, moderation, CMS settings, audit logs).
- **Gemini Puja Guide**: `PujaChatbot.tsx` → `/api/v1/chatbot` → `geminiService.ts` (`@google/genai`, `GEMINI_API_KEY` server-side only).

---

## Independent Installation & Startup

### Backend (standalone on port 5000)
```bash
cd backend
npm install
cp .env.example .env
npm run dev
```

### Frontend (standalone on port 5173, proxies `/api` to `:5000`)
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

### Unified Preview (root, port 3000)
```bash
npm run dev       # Express backend + Vite middleware on http://localhost:3000
npm run build     # Builds frontend/ into frontend/dist/
npm run lint      # Runs tsc --noEmit on both frontend/ and backend/
npm test          # Runs decoupled booking logic unit tests
```

---

## Development-Only Demo Accounts

Automatically seeded with **bcrypt** password hashes **only** when `NODE_ENV !== 'production'`. Disabled completely in production builds and never embedded in frontend source/bundles.

| Role | Email | Username | Mobile | Password | Redirect |
|---|---|---|---|---|---|
| `ADMIN` | `admin@pujaplatform.demo` | `demo_admin` | — | `Admin@12345` | `/admin/dashboard` |
| `USER` | `user@pujaplatform.demo` | `demo_user` | `9999999999` | `User@12345` | `/user/dashboard` |

Seeded sample data for `demo_user`: 3 bookings across `Confirmed`, `Pandit Assigned`, and `Completed` states (`MKS-DEMO-2001` to `2003`), 3 verified sandbox payments, 2 saved family Gotra profiles, and notifications.

---

## Storage, Caching & External Integrations

- **Database & Cache**: Uses an atomic file-backed JSON database (`data/ujjain-puja-db.json`), in-memory TTL caching (Redis semantics), sliding-window rate limiting, and Server-Sent Events (SSE) so the platform runs cleanly without requiring external MongoDB or Redis servers inside this container. Optional `MONGODB_URI` / `REDIS_URL` placeholders are documented in `backend/.env.example`.
- **Payments**: Runs in verifiable HMAC-SHA256 sandbox mode until `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are configured in server secrets.
- **Gemini AI Assistant**: Calls `@google/genai` server-side via `GEMINI_API_KEY` and returns HTTP 503 with a clear notice if the key is unset.
