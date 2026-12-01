# SoulToConnect

SoulToConnect is a full-stack pandit and astrology service platform. Customers can discover puja and astrology services, compare verified providers, reserve real availability, pay online, manage bookings, join eligible online sessions, and review completed services. Providers manage their offerings, availability, deliveries, earnings, and payout requests, while administrators oversee verification, catalog data, payments, refunds, payouts, and the financial ledger.

> This repository contains an actively developed minor-project application. Payment, email, storage, AI, SMS, and video features require the corresponding external services to be configured.

## Table of contents

- [Key capabilities](#key-capabilities)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Core workflows](#core-workflows)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Available scripts](#available-scripts)
- [API overview](#api-overview)
- [Testing](#testing)
- [Deployment and operations](#deployment-and-operations)
- [Security notes](#security-notes)
- [Troubleshooting](#troubleshooting)

## Key capabilities

### Customer experience

- Email or phone authentication with JWT-protected account routes.
- Public service catalog backed by database records.
- Verified provider profiles, offerings, delivery modes, prices, and availability.
- Temporary slot holds to prevent conflicting bookings during checkout.
- Razorpay order creation, signature verification, and webhook processing.
- Booking history, cancellation, rescheduling, service proofs, invoices, and reviews.
- Payment history including charges and eligible refunds.
- In-app and email notifications for important booking events.
- Online booking rooms using Socket.IO and WebRTC.
- Kundli, kundli matching, horoscope, astrology, and related tools.

### Provider experience

- Provider application and administrative verification workflow.
- Service offering management with price, currency, duration, and delivery modes.
- Availability calendar management.
- Booking execution, status changes, and proof uploads.
- Earnings, commission, payout history, and payout requests.

### Administrative experience

- Provider approval and rejection.
- Service catalog administration.
- Contact-request notifications and management.
- Payment, ledger, refund, reconciliation, and payout views.
- Role-protected routes and API endpoints.

### Platform services

- MongoDB persistence through Mongoose.
- Redis-backed public-response caching.
- BullMQ notification jobs with direct-delivery behavior when Redis is not configured.
- Gmail OAuth delivery through Nodemailer.
- Cloudinary media storage.
- Optional Twilio SMS and WhatsApp notifications.
- Double-entry accounting records for platform financial activity.

## Architecture

```mermaid
flowchart LR
    Customer[Customer]
    Provider[Verified provider]
    Admin[Administrator]

    Customer --> Web[React + Vite frontend]
    Provider --> Web
    Admin --> Web

    Web -->|REST / JSON| API[Node.js + Express API]
    Web <-->|Socket.IO / WebRTC signaling| Realtime[Socket.IO server]
    Realtime --> API

    API --> Mongo[(MongoDB)]
    API --> Redis[(Redis cache + BullMQ)]
    API --> Razorpay[Razorpay]
    Razorpay -->|Signed webhook| API
    API --> Cloudinary[Cloudinary]

    Redis --> Worker[Notification worker]
    Worker --> Gmail[Gmail OAuth]
    API --> Twilio[Twilio, optional]
```

The backend currently starts the BullMQ notification worker in the API process. This is convenient for the present deployment. A larger production deployment can run the worker as a separate process or container using the same code and queue.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 8, React Router, Tailwind CSS 4, Framer Motion, Zustand |
| UI and media | Lucide React, React Three Fiber, Drei, Spline, Three.js |
| Backend | Node.js, Express 5, Socket.IO |
| Database | MongoDB, Mongoose |
| Cache and jobs | Redis, ioredis, BullMQ |
| Authentication | JWT, bcryptjs, role-based middleware |
| Payments | Razorpay, signed payment verification, webhooks |
| Accounting | Ledger accounts, balanced ledger entries, earnings, payouts, refunds |
| Storage | Cloudinary, Multer |
| Communication | Nodemailer with Gmail OAuth, optional Twilio |
| Testing | Node.js test runner, API smoke tests, ESLint |

## Repository structure

```text
MinorProject/
├── README.md
└── SoulToConnnect/
    ├── frontend/
    │   ├── src/
    │   │   ├── components/       Shared UI and layout components
    │   │   ├── contexts/         Authentication, payment, and socket state
    │   │   ├── pages/            Customer, provider, and admin screens
    │   │   └── App.jsx           Frontend routes and application providers
    │   ├── .env.example
    │   ├── package.json
    │   └── vite.config.js
    └── backend/
        ├── src/
        │   ├── config/           Database, Redis, Razorpay, Cloudinary, Socket.IO
        │   ├── controllers/      Request and workflow controllers
        │   ├── middleware/       Authentication, roles, caching, rate limits
        │   ├── models/           MongoDB domain models
        │   ├── routes/           Express API routes
        │   ├── services/         Email, queue, ledger, payout, and notification logic
        │   ├── utils/            Lifecycle, signatures, and notification helpers
        │   └── workers/          BullMQ notification worker
        ├── test/                 Unit and API smoke tests
        ├── .env.example
        ├── package.json
        └── server.js             Backend entry point
```

## Core workflows

### Catalog service booking

1. A customer selects an active service and verified provider offering.
2. The customer selects a compatible future availability slot and delivery mode.
3. The backend creates a temporary slot hold to prevent a conflicting checkout.
4. The backend creates a payment order with a pending payment state.
5. Razorpay completes the checkout and the backend verifies the signature or signed webhook.
6. The captured payment confirms the booking and records the corresponding financial activity.
7. The provider starts and completes the service, optionally uploading proof.
8. Completion calculates platform commission and provider earnings.
9. The customer may submit a review for an eligible completed service.

### Cancellation and refund

Cancellation eligibility is determined by booking state, actor, scheduled start, and the configured cutoff. Eligible captured payments create a refund record and are returned through the original payment flow. Refund states remain visible while the payment provider processes the reversal.

### Provider settlement

Provider earnings are accounting records, not a transferable bank wallet. Completed services release eligible earnings after commission. Providers can request payouts when their available balance satisfies the configured minimum; the payment provider or administrator handles the actual bank settlement.

### Financial accounting

Money is stored in integer minor units—for example, paise for INR—to avoid floating-point errors. Ledger transactions contain balanced debit and credit entries linked to payment, refund, commission, earning, or payout records.

## Getting started

### Prerequisites

- Node.js `^20.19.0` or `>=22.12.0`
- npm
- MongoDB Atlas or a local MongoDB replica set
- Redis or a Redis Cloud database for caching and BullMQ jobs
- External service credentials for the features you intend to test

MongoDB transactions used by financial and payout workflows require a replica set. A standalone local MongoDB server is insufficient for those transaction-dependent operations.

### 1. Clone the repository

```bash
git clone https://github.com/iiitianrajan/MinorProject.git
cd MinorProject/SoulToConnnect
```

### 2. Install dependencies

```bash
cd backend
npm ci

cd ../frontend
npm ci
```

### 3. Create environment files

From `SoulToConnnect/`:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

PowerShell equivalent:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Replace placeholder values in both files. Never commit `.env` files or real credentials.

### 4. Start the backend

```bash
cd backend
npm run dev
```

The default API address is `http://localhost:3000`. Verify it with:

```text
GET http://localhost:3000/health
```

Expected response:

```json
{ "status": "ok" }
```

### 5. Start the frontend

In a second terminal:

```bash
cd SoulToConnnect/frontend
npm run dev
```

The default frontend address is `http://localhost:5173`.

## Environment configuration

Use the committed example files as the source of truth:

- [`SoulToConnnect/backend/.env.example`](SoulToConnnect/backend/.env.example)
- [`SoulToConnnect/frontend/.env.example`](SoulToConnnect/frontend/.env.example)

### Backend variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `PORT` | No | Express port; defaults to `3000` |
| `NODE_ENV` | Recommended | Enables production proxy and operational behavior |
| `FRONTEND_URL` | Yes | Allowed frontend origin and links used in emails |
| `MONGO_URI` | Yes | MongoDB connection string; `MONGODB_URI` is also supported |
| `JWT_SECRET_KEY` | Yes | JWT signing secret; `JWT_SECRET` is also supported |
| `REDIS_URL` | Recommended | Redis connection for caching and BullMQ |
| `NOTIFICATION_QUEUE_CONCURRENCY` | No | BullMQ worker concurrency |
| `SLOT_HOLD_MINUTES` | No | Temporary catalog slot-hold duration |
| `SERVICE_CANCELLATION_CUTOFF_HOURS` | No | Customer cancellation cutoff |
| `DEFAULT_CURRENCY` | No | Platform default currency code |
| `PLATFORM_COMMISSION_BPS` | No | Commission in basis points; `1500` means 15% |
| `MIN_PAYOUT_MINOR` | No | Minimum payout request in currency minor units |
| `RAZORPAY_KEY_ID` | For payments | Razorpay public identifier |
| `RAZORPAY_KEY_SECRET` | For payments | Razorpay server secret |
| `RAZORPAY_WEBHOOK_SECRET` | For webhooks | Validates raw Razorpay webhook payloads |
| `CLOUD_NAME` | For uploads | Cloudinary cloud name |
| `CLOUD_API_KEY` | For uploads | Cloudinary API key |
| `CLOUD_API_SECRET` | For uploads | Cloudinary API secret |
| `EMAIL_USER` | For email | Gmail sender account |
| `CLIENT_ID` | For email | Google OAuth client ID |
| `CLIENT_SECRET` | For email | Google OAuth client secret |
| `REFRESH_TOKEN` | For email | Valid Gmail OAuth refresh token |
| `EMAIL_DELIVERY_MODE` | No | `gmail`, `auto`, or `console` |
| `EMAIL_FALLBACK_ON_ERROR` | No | Allows console fallback only in supported fallback mode |
| `SUPPORT_EMAIL` | Recommended | Destination for contact requests |
| `TWILIO_*` | Optional | SMS and WhatsApp delivery settings |
| `OPENROUTER_API_KEY` | For AI chat | AI provider credential |
| `BASE_URL` | Recommended | Application base URL used by integrations |

For strict real email delivery, use:

```env
EMAIL_DELIVERY_MODE=gmail
EMAIL_FALLBACK_ON_ERROR=false
```

Verify Gmail authentication without sending an email:

```bash
cd SoulToConnnect/backend
node -e "require('./src/services/email.service').verifyEmailTransport().then(console.log).catch(console.error)"
```

### Frontend variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | Yes | Backend origin, such as `http://localhost:3000` |
| `VITE_DEFAULT_CURRENCY` | Recommended | Currency displayed by frontend payment views |
| `VITE_RTC_ICE_SERVERS` | Production video | JSON array of STUN/TURN server definitions |

`VITE_*` values are embedded during the frontend build. Set production values before running `npm run build`.

## Available scripts

### Frontend

Run from `SoulToConnnect/frontend`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create the production frontend build |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint across the frontend |

### Backend

Run from `SoulToConnnect/backend`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the API with Nodemon |
| `npm start` | Start the API with Node.js |
| `npm test` | Run booking-lifecycle and financial-accounting tests |
| `npm run test:api` | Run smoke tests against a running backend |

## API overview

| Base path | Responsibility | Typical access |
| --- | --- | --- |
| `/api/auth` | Signup, login, current user, user administration | Public/authenticated/admin |
| `/api/services` | Service catalog and service-provider discovery | Public/admin |
| `/api/providers` | Provider applications, profiles, offerings, availability, verification | Public/provider/admin |
| `/api/bookings` | Slot holds, catalog bookings, lifecycle actions, proofs | Authenticated/provider |
| `/api/payment` | Razorpay orders, payment verification, signed webhook | Authenticated/provider callback |
| `/api/finance` | Payment history, invoices, earnings, payouts, ledger, refunds | Authenticated/provider/admin |
| `/api/notifications` | User notifications and read state | Authenticated |
| `/api/review` | Service and provider reviews | Public/authenticated |
| `/api/contact` | Contact submissions and administrative follow-up | Public/admin |
| `/api/puja` | Legacy puja catalog management | Public/authorized manager |
| `/api/astrologer` | Astrologer profiles | Public/authenticated |
| `/api/kundli` | Location search, kundli charts, matching | Public or route-specific |
| `/api/horoscope` | Horoscope results | Authenticated |
| `/api/blog` | Published blog posts and admin-managed article CRUD | Public/admin |
| `/api/ai` | AI chat integration | Route-specific |
| `/api/public` | Cached public homepage summaries | Public |

Protected requests use:

```http
Authorization: Bearer <jwt>
```

The Razorpay webhook is registered before the global JSON parser so signature verification can use the untouched request body:

```text
POST /api/payment/webhook
```

## Testing

### Backend unit tests

```bash
cd SoulToConnnect/backend
npm test
```

The current unit suite covers booking cancellation and rescheduling rules, video-room eligibility, commission calculations, balanced ledger entries, and rejection of unsafe accounting input.

### Backend API smoke tests

Start the backend first, then run:

```bash
cd SoulToConnnect/backend
npm run test:api
```

Use `TEST_BASE_URL` when testing a non-default backend:

```bash
TEST_BASE_URL=https://your-api.example.com npm run test:api
```

### Frontend validation

```bash
cd SoulToConnnect/frontend
npm run lint
npm run build
```

## Deployment and operations

### Frontend

- Build command: `npm ci && npm run build`
- Output directory: `dist`
- Configure SPA fallback so unknown server paths return `index.html`; React Router renders the application 404 page for unmatched client routes.
- Set `VITE_API_URL` and other `VITE_*` variables before the build.

### Backend

- Install command: `npm ci`
- Start command: `npm start`
- Health check: `GET /health`
- Configure `FRONTEND_URL` to match the deployed frontend exactly.
- Configure the Razorpay webhook URL as `https://<api-host>/api/payment/webhook`.
- Keep MongoDB, Redis, payment, storage, and email credentials in the deployment secret manager.

### Redis and BullMQ

- Use a TLS Redis URL when required by the provider.
- BullMQ recommends a `noeviction` Redis policy. A volatile eviction policy can remove queue data.
- The application can deliver notification work directly when Redis is omitted, but Redis is recommended for retries, backoff, observability, and reliable background processing.

### MongoDB

- Use MongoDB Atlas or another replica-set deployment for financial transactions.
- Add the deployment host to the database network access list.
- Do not place database credentials in source control or frontend variables.

### Video calls

The configured STUN server may work on permissive networks. Production WebRTC requires a TURN service for users behind restrictive NATs and firewalls. Supply it through `VITE_RTC_ICE_SERVERS`.

### Docker

The application is suitable for containerization, but Dockerfiles and a Compose file are not currently included. A future container setup should build the Vite frontend with a multi-stage image, run the API and worker as separate services, and continue using managed MongoDB and Redis or explicitly configured local equivalents.

## Security notes

- Never commit `.env`, OAuth refresh tokens, API keys, JWT secrets, or payment credentials.
- Rotate any credential that has appeared in logs, screenshots, commits, or chat messages.
- Use a long random JWT secret in every deployed environment.
- Keep Gmail delivery in strict mode in production so authentication failures are visible.
- Validate Razorpay signatures and webhooks server-side; never trust frontend payment state alone.
- Restrict Cloudinary upload types and sizes according to production requirements.
- Keep CORS origins explicit through `FRONTEND_URL`.
- Place the backend behind HTTPS in production.
- Configure a TURN service with short-lived credentials for production video where possible.

## Troubleshooting

### Backend cannot connect to MongoDB

- Confirm `MONGO_URI` or `MONGODB_URI` is present.
- Check DNS and the MongoDB Atlas network access list.
- Confirm the database user and password are valid.
- Use a replica set for transaction-dependent finance operations.

### Redis reports `ENOTFOUND`

- Copy the host exactly from the Redis provider dashboard.
- Use the provider's complete `redis://` or `rediss://` URL.
- Confirm DNS and outbound network access from the deployment environment.

### BullMQ warns about the eviction policy

Change the Redis database policy to `noeviction`. Queue correctness should not depend on keys surviving an eviction policy intended for disposable cache data.

### Gmail reports `invalid_grant`

The OAuth refresh token is expired, revoked, associated with a different OAuth client, or otherwise invalid. Generate a new offline-access refresh token for the configured client, update `REFRESH_TOKEN`, and restart the backend. Docker or redeployment alone will not repair an invalid token.

### Browser requests are blocked by CORS

- Set `FRONTEND_URL` to the exact frontend origin without a trailing path.
- Restart the backend after changing environment variables.
- Confirm `VITE_API_URL` points to the deployed backend.

### Payments remain pending

- Confirm the Razorpay key pair belongs to the same mode and account.
- Verify `RAZORPAY_WEBHOOK_SECRET` matches the configured webhook.
- Check that the webhook reaches `/api/payment/webhook` without a proxy altering the raw body.
- Review backend logs and payment-order status before retrying a customer action.

---

For implementation details, start with [`SoulToConnnect/frontend/src/App.jsx`](SoulToConnnect/frontend/src/App.jsx), [`SoulToConnnect/backend/src/app.js`](SoulToConnnect/backend/src/app.js), and [`SoulToConnnect/backend/server.js`](SoulToConnnect/backend/server.js).
