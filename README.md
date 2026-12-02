# SoulToConnect

SoulToConnect is a full-stack marketplace for booking puja and astrology services from verified pandits. It connects customers, pandits, and administrators through a payment-linked service workflow with real availability, protected bookings, service delivery, financial accounting, notifications, and booking-authorized video rooms.

## Live application

| Service | URL |
| --- | --- |
| Frontend | [minorproject-frontend.onrender.com](https://minorproject-frontend.onrender.com) |
| Backend API | [minorproject-backend.onrender.com](https://minorproject-backend.onrender.com) |
| Health check | [minorproject-backend.onrender.com/health](https://minorproject-backend.onrender.com/health) |

> External integrations such as Razorpay, Gmail, Redis, Cloudinary, OpenRouter, Twilio, and production TURN relay require valid deployment credentials. Never commit those credentials to the repository.

## Contents

- [Product scope](#product-scope)
- [Core workflow](#core-workflow)
- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Repository structure](#repository-structure)
- [Local development](#local-development)
- [Environment variables](#environment-variables)
- [Scripts and testing](#scripts-and-testing)
- [API overview](#api-overview)
- [Deployment](#deployment)
- [Operational notes](#operational-notes)

## Product scope

SoulToConnect has three application roles: customer, pandit, and administrator.

### Customer

- Create an account and authenticate through protected JWT sessions.
- Explore database-backed services and verified pandit offerings.
- Compare prices, delivery modes, provider profiles, and availability.
- Hold an available slot while completing checkout.
- Pay through Razorpay and receive a confirmed booking only after verified payment.
- Cancel or reschedule eligible bookings.
- Track payment history, invoices, refunds, notifications, and service proof.
- Join booking-authorized online sessions through Socket.IO and WebRTC.
- Review an eligible completed service.
- Use kundli, kundli matching, horoscope, blog, and contact-support features.

### Pandit

- Submit a provider application for administrative verification.
- Maintain a public profile and optional public WhatsApp contact.
- Create service offerings with duration, price, delivery mode, and currency.
- Publish and manage availability slots.
- View assigned bookings, start service delivery, upload proof, and complete work.
- View gross earnings, platform commission, available balance, payout history, and payout requests.

### Administrator

- Approve or reject pandit applications.
- Create and manage the service catalog.
- Publish and manage blog articles.
- Receive contact-submission notifications; authenticated admin APIs support review and status updates.
- Monitor payments, refunds, provider earnings, payouts, reconciliation, and ledger entries.
- Access role-protected administration routes and APIs.

## Core workflow

```text
Discover service
      |
Choose verified pandit offering
      |
Select delivery mode and available slot
      |
Create temporary slot hold
      |
Create Razorpay payment order
      |
Verify payment signature or signed webhook
      |
Confirm booking and record financial entries
      |
Pandit starts and completes the service
      |
Release pandit earnings and platform commission
      |
Customer reviews the completed booking
```

Important workflow rules:

- A slot hold is temporary and is not a confirmed booking.
- A service booking is confirmed only after successful payment verification.
- Video rooms accept only the customer and verified pandit attached to a paid online booking in `CONFIRMED` or `IN_PROGRESS` state.
- Service completion calculates commission and records provider earnings in integer minor units.
- A pandit balance is an earnings and payout statement, not a transferable bank wallet.
- Reviews are linked to eligible completed bookings.

## Architecture

```mermaid
flowchart LR
    Customer[Customer]
    Pandit[Verified pandit]
    Admin[Administrator]

    Customer --> UI[React + Vite frontend]
    Pandit --> UI
    Admin --> UI

    UI -->|REST / JSON| API[Node.js + Express API]
    UI <-->|Socket.IO signaling| Realtime[Socket.IO server]
    UI <-->|WebRTC media| Peer[Other booking participant]

    API --> Mongo[(MongoDB Atlas)]
    API --> Redis[(Redis cache + BullMQ)]
    API --> Razorpay[Razorpay]
    Razorpay -->|Signed webhook| API
    API --> Cloudinary[Cloudinary]
    API --> OpenRouter[OpenRouter]

    Redis --> Worker[Notification worker]
    Worker --> Gmail[Gmail OAuth]
    API --> Twilio[Twilio - optional]
```

The current deployment starts the BullMQ notification worker in the backend process. The WebRTC media stream is peer-to-peer when possible; Socket.IO is used for authenticated room membership and signaling.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 8, React Router 7, Tailwind CSS 4 |
| UI | Lucide React, Framer Motion, React Toastify |
| Backend | Node.js, Express 5, Socket.IO 4 |
| Database | MongoDB, Mongoose |
| Cache and jobs | Redis, ioredis, BullMQ |
| Authentication | JWT, bcryptjs, role-based middleware |
| Payments | Razorpay orders, signature verification, signed webhooks |
| Finance | Double-entry ledger, refunds, earnings, commission, payouts |
| Storage | Cloudinary, Multer |
| Communication | Nodemailer with Gmail OAuth, optional Twilio |
| AI support | OpenRouter-powered Divine AI product assistant |
| Realtime media | WebRTC with STUN/TURN ICE configuration |
| Quality | ESLint, Node.js test runner, API smoke tests |

## Repository structure

```text
MinorProject/
|-- README.md
`-- SoulToConnnect/
    |-- frontend/
    |   |-- src/
    |   |   |-- components/     Shared UI, layout, auth, and chat components
    |   |   |-- contexts/       Authentication, payment, and socket state
    |   |   |-- pages/          Public, customer, pandit, and admin pages
    |   |   |-- routes/         React Router route configuration
    |   |   `-- services/       Frontend API clients
    |   |-- .env.example
    |   |-- package.json
    |   `-- vite.config.js
    `-- backend/
        |-- src/
        |   |-- config/         Database, Redis, payment, media, and Socket.IO setup
        |   |-- controllers/    Business workflow controllers
        |   |-- middleware/     Authentication, roles, cache, and rate limiting
        |   |-- models/         MongoDB domain models
        |   |-- routes/         Express API routes
        |   |-- services/       Email, finance, ledger, payout, and queue services
        |   |-- utils/          Lifecycle, signature, and notification helpers
        |   `-- workers/        BullMQ notification worker
        |-- test/               Unit and API smoke tests
        |-- .env.example
        |-- package.json
        `-- server.js           Backend entry point
```

The directory name `SoulToConnnect` reflects the current repository structure and is intentionally used in the commands below.

## Local development

### Prerequisites

- Node.js `^20.19.0` or `>=22.12.0`
- npm
- MongoDB Atlas or another MongoDB replica set
- Redis for caching and reliable BullMQ processing
- Credentials for any external integrations you want to test

MongoDB transaction-based finance operations require a replica set. MongoDB Atlas satisfies this requirement.

### 1. Clone and install

```bash
git clone https://github.com/iiitianrajan/MinorProject.git
cd MinorProject/SoulToConnnect

cd backend
npm ci

cd ../frontend
npm ci
```

### 2. Create environment files

From `SoulToConnnect/`:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Replace every required placeholder. Do not commit either `.env` file.

### 3. Start the application

From the repository root, open two terminals.

Backend terminal:

```bash
cd SoulToConnnect/backend
npm run dev
```

Frontend terminal:

```bash
cd SoulToConnnect/frontend
npm run dev
```

Local addresses:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:3000`
- Health check: `http://localhost:3000/health`

## Environment variables

Use the committed examples as the source of truth:

- [`SoulToConnnect/backend/.env.example`](SoulToConnnect/backend/.env.example)
- [`SoulToConnnect/frontend/.env.example`](SoulToConnnect/frontend/.env.example)

### Required backend configuration

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | Runtime mode; use `production` on Render |
| `FRONTEND_URL` | Exact allowed frontend origin and application URL used in email links |
| `MONGO_URI` | MongoDB connection string; `MONGODB_URI` is also accepted |
| `JWT_SECRET_KEY` | JWT signing secret; `JWT_SECRET` is also accepted |
| `RAZORPAY_KEY_ID` | Razorpay account key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay server-side secret |
| `RAZORPAY_WEBHOOK_SECRET` | Verifies signed Razorpay webhook payloads |
| `CLOUD_NAME` | Cloudinary cloud name |
| `CLOUD_API_KEY` | Cloudinary API key |
| `CLOUD_API_SECRET` | Cloudinary API secret |

### Backend services and policy

| Variable | Purpose |
| --- | --- |
| `REDIS_URL` | Redis connection for cache and BullMQ jobs |
| `NOTIFICATION_QUEUE_CONCURRENCY` | Notification worker concurrency |
| `EMAIL_USER` | Gmail sender account |
| `CLIENT_ID`, `CLIENT_SECRET`, `REFRESH_TOKEN` | Gmail OAuth credentials |
| `SUPPORT_EMAIL` | Destination for contact notifications |
| `EMAIL_DELIVERY_MODE` | `gmail`, `auto`, or `console` |
| `EMAIL_FALLBACK_ON_ERROR` | Controls supported email fallback behavior |
| `OPENROUTER_API_KEY` | Divine AI Agent provider credential |
| `OPENROUTER_MODEL` | Optional OpenRouter model override |
| `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER` | Optional SMS delivery |
| `SLOT_HOLD_MINUTES` | Temporary checkout hold duration |
| `SERVICE_CANCELLATION_CUTOFF_HOURS` | Customer cancellation cutoff |
| `PLATFORM_COMMISSION_BPS` | Platform commission in basis points; `1500` means 15% |
| `MIN_PAYOUT_MINOR` | Minimum payout request in currency minor units |
| `DEFAULT_CURRENCY` | Default backend currency code |

### Frontend configuration

| Variable | Purpose |
| --- | --- |
| `VITE_API_URL` | Backend origin used by REST and Socket.IO |
| `VITE_DEFAULT_CURRENCY` | Display currency used in pandit workspace views |
| `VITE_RTC_ICE_SERVERS` | JSON array containing STUN/TURN ICE server definitions |

`VITE_*` values are embedded into the browser bundle during the frontend build. They must never contain private server credentials. For production TURN, prefer short-lived credentials issued by a trusted backend or TURN provider.

## Scripts and testing

### Frontend

Run from `SoulToConnnect/frontend`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create the production bundle in `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint |

### Backend

Run from `SoulToConnnect/backend`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the API with Nodemon |
| `npm start` | Start the API with Node.js |
| `npm test` | Run booking-lifecycle and financial-accounting tests |
| `npm run test:api` | Test a running backend's health and public APIs |

Complete local validation:

```bash
cd SoulToConnnect/backend
npm test

cd ../frontend
npm run lint
npm run build
```

Test the deployed public API:

```powershell
cd SoulToConnnect/backend
$env:TEST_BASE_URL="https://minorproject-backend.onrender.com"
npm run test:api
```

## API overview

| Base path | Responsibility |
| --- | --- |
| `/api/auth` | Signup, login, current account, and user administration |
| `/api/services` | Service catalog and verified pandit discovery |
| `/api/providers` | Pandit applications, profiles, offerings, availability, and verification |
| `/api/bookings` | Slot holds and service-booking lifecycle |
| `/api/payment` | Razorpay order creation, verification, and signed webhook |
| `/api/finance` | Customer payments, invoices, provider earnings, payouts, refunds, and ledger |
| `/api/notifications` | Account notifications and read state |
| `/api/review` | Booking-linked service reviews |
| `/api/contact` | Contact submissions and admin management |
| `/api/blog` | Published articles and admin CRUD |
| `/api/kundli` | Location search, kundli charts, and matching |
| `/api/horoscope` | Authenticated horoscope results |
| `/api/ai` | Rate-limited Divine AI product-support chat |
| `/api/public` | Cached public summary data |

Protected requests use:

```http
Authorization: Bearer <jwt>
```

The Razorpay webhook endpoint is:

```text
POST /api/payment/webhook
```

It is registered before the global JSON parser so the signature can be verified against the untouched request body.

## Deployment

Both current deployments run on Render.

### Frontend service

```text
Root directory: SoulToConnnect/frontend
Build command: npm ci && npm run build
Publish directory: dist
```

Production frontend environment:

```env
VITE_API_URL=https://minorproject-backend.onrender.com
VITE_DEFAULT_CURRENCY=INR
```

Configure an SPA rewrite so client-side routes resolve to `index.html`.

### Backend web service

```text
Root directory: SoulToConnnect/backend
Build command: npm ci
Start command: npm start
Health check path: /health
```

Required production origin configuration:

```env
NODE_ENV=production
FRONTEND_URL=https://minorproject-frontend.onrender.com
```

Configure the Razorpay webhook URL as:

```text
https://minorproject-backend.onrender.com/api/payment/webhook
```

After changing a frontend `VITE_*` variable, trigger a new frontend build. After changing a backend variable, restart or redeploy the backend service.

## Operational notes

### Payments and accounting

- Store monetary values as integer minor units, such as paise for INR.
- Keep Razorpay key mode, order mode, and webhook secret consistent.
- Never confirm a booking from frontend state alone.
- Ledger transactions must remain balanced across their debit and credit entries.

### Redis and BullMQ

- Prefer a TLS `rediss://` URL when required by the provider.
- BullMQ should use a Redis database with a `noeviction` policy.
- When Redis is unavailable, the application can attempt direct notification delivery, but queue retries and durability are reduced.

### Email

- Production Gmail delivery requires a valid OAuth refresh token tied to the configured client.
- `invalid_grant` means the token is expired, revoked, or associated with different OAuth credentials.
- Use `EMAIL_DELIVERY_MODE=console` only for local development when real delivery is intentionally disabled.

### Video calls

- Socket.IO authenticates participants and relays WebRTC signaling through the backend.
- Camera and microphone access require HTTPS in production and explicit browser permission.
- A STUN-only configuration may fail on restrictive corporate, mobile, or symmetric-NAT networks.
- Configure a TURN relay for reliable production calls.
- The current in-memory Socket.IO room adapter is appropriate for one backend instance. Horizontal scaling requires a shared Socket.IO adapter and compatible session routing.

### Security

- Never commit `.env`, database URLs, JWT secrets, payment keys, OAuth tokens, or API credentials.
- Rotate any secret that appears in logs, screenshots, commits, or chat messages.
- Keep `FRONTEND_URL` restricted to the exact deployed frontend origin.
- Keep authorization and ownership checks on every customer, pandit, admin, finance, and video-room action.
- Validate uploads, payment signatures, webhook signatures, and all server-side state transitions.

---

Start code exploration with:

- [`SoulToConnnect/frontend/src/App.jsx`](SoulToConnnect/frontend/src/App.jsx)
- [`SoulToConnnect/frontend/src/routes/AppRoutes.jsx`](SoulToConnnect/frontend/src/routes/AppRoutes.jsx)
- [`SoulToConnnect/backend/src/app.js`](SoulToConnnect/backend/src/app.js)
- [`SoulToConnnect/backend/server.js`](SoulToConnnect/backend/server.js)
