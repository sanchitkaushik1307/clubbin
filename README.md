# clubbin.

**Find your people. Own the night.**

CLUBBIN is an Indian nightlife social discovery and matchmaking platform designed for adults (21+) to find 1-to-1 clubbing partners, join or host curated groups, discover venues and plans around them, and coordinate safely in real time.

> **Important Platform Policy:** CLUBBIN is a nightlife social coordination platform, not a dating application. CLUBBIN never guarantees free entry, guest-list slots, or club admission. Venue door policies, gender ratios, cover charges, and legal age verification (21+ / 25+ depending on state and venue) are controlled solely by individual venues.

---

## Architecture

Monorepo managed via npm workspaces:

- `packages/shared` (`@clubbin/shared`): Shared TypeScript types, Zod validation schemas, domain enums, and configurable matchmaking weights.
- `apps/api` (`@clubbin/api`): Node.js + Express + TypeScript + Socket.IO + Prisma ORM + PostgreSQL backend.
- `apps/web` (`@clubbin/web`): React + Vite + TypeScript + Tailwind CSS + TanStack Query + React Hook Form + Zod frontend.

### Key Modules

- **Auth & Sessions**: Email/password (bcryptjs cost 12), HTTP-only JWT cookies + refresh session revocation, double-submit CSRF cookie protection, Google OAuth2 callback, email verification, password reset.
- **Data Minimisation & Safety**: Public projections strip email, DOB, phone, and exact coordinates. Includes block/unblock, report queue (users, messages, groups, plans), DPDP-aligned JSON export, account deletion/anonymization, and expiring trusted-contact plan share links.
- **Matchmaking Engine**: Weighted scoring (`location: 25`, `dateTime: 25`, `music: 20`, `nightlife: 15`, `budget: 10`, `interests: 5` — configurable by admins via `SystemConfig`), mandatory same-city, age-range, and partner-preference filtering, atomic mutual match + chat unlock.
- **Groups & Plans**: IST (`Asia/Kolkata`) plan scheduling with automatic expiry, group creation, join requests, host approval/rejection transactions, automatic capacity transitions (`OPEN` -> `FULL`).
- **Real-Time Messaging**: Authenticated Socket.IO rooms enforcing `ConversationMember` membership, read receipts, typing indicators, XSS sanitization, and reconnection handling.
- **Monetisation**: Clubbin Plus subscriptions with Razorpay order creation, server-side HMAC-SHA256 payment signature verification, and signed webhook validation (`x-razorpay-signature`).
- **Admin Console**: Role-protected overview metrics, user search & suspension, report moderation, venue & promotion management, payment records, configurable match weights, and `AdminAuditLog`.

---

## Local Development Setup

### 1. Prerequisites

- Node.js `>= 20`
- PostgreSQL `>= 15` (or use the included local PGlite PostgreSQL TCP runner for zero-install local development)

### 2. Install Dependencies

```bash
npm install
npm run build:shared
```

### 3. Configure Environment

Copy `.env.example` to `.env` (and `apps/api/.env` with `DATABASE_URL` for Prisma CLI):

```bash
cp .env.example .env
```

### 4. Start Database, Migrate & Seed

If you do not have a system PostgreSQL service running, start the included local PostgreSQL-compatible PGlite server in one terminal:

```bash
cd apps/api
npx tsx scripts/local-pg.ts
```

Then generate Prisma client, deploy migrations, and seed demo data:

```bash
npm run db:generate
npm run db:deploy
npm run db:seed
```

Seeded demo accounts (for local evaluation only):
- Member: `aarav.demo@clubbin.in` / `Clubbin@123`
- Admin: `admin@clubbin.in` / `Admin@1234`

### 5. Run Development Servers

```bash
npm run dev
```

- Web app: `http://localhost:5173`
- API server: `http://localhost:4000`
- Health check: `GET http://localhost:4000/health`

---

## Environment Variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `JWT_ACCESS_SECRET` | Yes | Signing secret for access tokens |
| `JWT_REFRESH_SECRET` | Yes | Signing secret for refresh tokens |
| `COOKIE_SECRET` | Yes | Cookie signing secret |
| `APP_URL` | Yes | Public frontend URL (CORS & email links) |
| `API_URL` | Yes | Public backend API URL |
| `CORS_ORIGINS` | Yes | Comma-separated allowed origins |
| `COOKIE_DOMAIN` | Prod | Cookie domain for cross-subdomain auth |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_CALLBACK_URL` | Optional | Google OAuth2 login |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Optional | Avatar & venue image uploads |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` / `RAZORPAY_WEBHOOK_SECRET` | Optional | Clubbin Plus INR subscriptions |
| `RESEND_API_KEY` / `EMAIL_FROM` | Optional | Transactional verification & alert emails |
| `VITE_API_URL` / `VITE_SOCKET_URL` | Prod | Production API & Socket.IO base URL for Vite |

---

## API Overview (`/api/v1`)

- `GET /health` — Service & PostgreSQL connectivity check
- `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/refresh`, `GET /auth/me`
- `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/forgot-password`, `POST /auth/reset-password`
- `GET /auth/google`, `GET /auth/google/callback`, `GET /auth/integrations`
- `POST /users/onboarding`, `PATCH /users/profile`, `PATCH /users/settings`, `POST /users/avatar`, `GET /users/public/:id`, `GET /users/data-export`, `DELETE /users/account`
- `GET /locations/cities`, `GET /locations/venues`, `GET /locations/venues/:id`
- `GET /plans`, `GET /plans/mine`, `GET /plans/:id`, `POST /plans`, `PATCH /plans/:id`, `POST /plans/:id/cancel`, `POST /plans/:id/share-trusted`, `GET /plans/shared/:token`
- `GET /groups`, `GET /groups/mine`, `POST /groups`, `POST /groups/:id/join`, `POST /groups/:id/requests/:requestId/review`, `POST /groups/:id/leave`, `POST /groups/:id/close`
- `GET /matchmaking/discover`, `POST /matchmaking/swipe`, `GET /matchmaking/matches`, `GET /matchmaking/incoming-likes`, `DELETE /matchmaking/matches/:matchId`
- `GET /chat`, `GET /chat/:id/messages`, `POST /chat/:id/messages`, `POST /chat/:id/read`
- `GET /safety/blocks`, `POST /safety/block`, `DELETE /safety/block/:blockedId`, `POST /safety/report`
- `GET /notifications`, `PATCH /notifications/:id/read`, `POST /notifications/read-all`
- `GET /payments/plans`, `POST /payments/create-order`, `POST /payments/verify`, `POST /payments/webhook`
- `GET /admin/overview`, `GET /admin/users`, `PATCH /admin/users/:id/status`, `GET /admin/reports`, `PATCH /admin/reports/:id`, `POST /admin/venues`, `PATCH /admin/venues/:id`, `GET /admin/plans`, `POST /admin/cities`, `POST /admin/areas`, `GET /admin/promotions`, `POST /admin/promotions`, `GET /admin/payments`, `GET /admin/audit-logs`, `PUT /admin/match-weights`

---

## Testing

```bash
# Backend API integration tests (Supertest + Vitest against PostgreSQL)
npm run test:api

# Frontend component tests (Vitest + React Testing Library)
npm run test:web

# Type-check all workspaces
npm run lint

# Production builds
npm run build

# Playwright E2E browser tests (requires API & Web servers running)
npm run test:e2e
```

---

## Production Deployment Guide

### 1. Managed PostgreSQL
1. Provision a PostgreSQL 15+ instance (Neon, Supabase, RDS, Render Postgres, or Railway Postgres).
2. Set `DATABASE_URL` with `?sslmode=require`.
3. Run migrations from `apps/api`:
   ```bash
   npx prisma migrate deploy
   ```
4. Seed initial cities, music genres, and interests (or full demo data only in staging):
   ```bash
   npx tsx prisma/seed.ts
   ```

### 2. Backend Deployment (Render or Railway)
- **Render**: Use the included `render.yaml` blueprint. Configure environment secrets (`DATABASE_URL`, `APP_URL`, `API_URL`, `CORS_ORIGINS`, optional `RAZORPAY_*`, `RESEND_API_KEY`, `CLOUDINARY_*`, `GOOGLE_*`).
- **Railway**: Deploy using `railway.json`. Set the same environment variables and point `healthcheckPath` to `/health`.

### 3. Frontend Deployment (Vercel)
1. Import the repository into Vercel with Root Directory set to `apps/web` (with `apps/web/vercel.json` handling SPA rewrites and headers).
2. Configure environment variables in Vercel:
   - `VITE_API_URL=https://api.yourdomain.com`
   - `VITE_SOCKET_URL=https://api.yourdomain.com`
   - `VITE_RAZORPAY_KEY_ID=<your-razorpay-key-id>`
3. Deploy and verify `CORS_ORIGINS` and `APP_URL` on the backend match your Vercel production domain.
