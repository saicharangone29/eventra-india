# Eventra India — AI Event, Venue Seating & Partner Management Platform

Eventra India is a full-stack **MERN + Socket.io** event management, venue ticketing, and partner operations platform designed for concerts, conferences, summits, and cultural showcases across India (INR-first pricing, Razorpay checkout & webhooks, AWS S3 + MongoDB document links, AES-256-GCM KYC encryption, and Gemini AI assistants).

---

## Core Features by Role

### 1. Public & Member / Attendee Experience
- **Event Discovery & Search**: Featured active shows on Home (`/`), category/format filtering on Shows & Events (`/explore`), and natural-language AI search (`/api/ai/search`). Ended shows are automatically closed and removed from active Home and Shows listings.
- **Interactive Venue Seat Selection**: Theater, arena, and conference layouts (`SeatMapPicker`) with AI Best-Sightline / Best-Value suggestions, strict **4 seats per user per event** limit, and atomic concurrent booking locks (`409 Conflict` race guard + 10-minute checkout hold release).
- **Per-Seat Delegate Details & Promo Engine**: Collects per-seat attendee details (meal preferences, kit size, age group, accessibility) plus promo code validation (`maxUses`, expiry, active status) and priority **Waitlists** on sold-out shows with automated email/in-app alerts upon cancellations.
- **Razorpay Checkout & Webhooks**: Server-side Razorpay order creation, cryptographic signature verification, asynchronous `payment.captured` and `refund.processed` webhook reconciliation (`POST /api/payments/webhook`), downloadable **QR E-Tickets (PDF)**, **Tax Invoices (PDF)**, and live **Cancellation & Refund Tracking**.
- **Showtime Live Polls & Stage Q&A**: Live Socket.io polls visible strictly to authenticated users while the event is actively running (`startDate <= now <= endDate`), auto-closing immediately when a show ends or is cancelled.
- **Light & Dark Theme + Responsive Design**: Custom Eventra geometric crest & SVG favicon, persistent Light/Dark mode switcher, and responsive layouts across mobile, tablet, and desktop.

### 2. Event Organizer Console
- **Required Schedule & Auto-Expiry Engine**: Enforces start date/time and closing date/time (`endDate > startDate` and in the future) across both manual publishing and the **1-Prompt AI Event Architect**. Background sweepers automatically transition expired events to `completed` and remove them from public current event/show listings.
- **Custom Cover Media Uploads**: Upload custom JPEG/PNG banners (`<= 1 MB`) stored in AWS S3 (or encrypted local fallback) with persistent links saved in MongoDB.
- **Competitive Vendor RFP & Escrow Workflow**: Post open RFPs, compare multi-vendor quotes, award contracts with SOW clauses, fund escrow via Razorpay, request revisions, approve milestones, and dispatch attendee logistics manifests directly to vendors.
- **Ground Staff Assignment & Analytics**: Assign on-ground gate officers with shift details, run AI dynamic pricing analysis, monitor Recharts telemetry, export CSV/PDF reports, and manage promo codes.

### 3. Vendor & Partner Onboarding Portal (`/partners`)
- Dedicated onboarding portal separated from consumer sign-in with **Organizer** and **Vendor** tracks, Indian KYC document uploads (`PAN`, `GSTIN`, `MSME Udyam`, `FSSAI/Trade License`, `Cancelled Cheque`), and bank details.
- **Mandatory Re-Verification Lock**: If an approved Organizer or Vendor updates any compliance document on `/profile`, the document is encrypted and saved, `verificationStatus` immediately resets to `pending_review`, and commercial APIs return `403` until Super Admin re-verifies.

### 4. Ground Staff Console
- Assigned gate shift roster, live **Camera QR Code Scanner** (`html5-qrcode`) verifying cryptographic HMAC ticket signatures, delegate check-in counters, and gate incident reporting.

### 5. Super Admin Governance Console
- Platform GMV & fee telemetry, 1-click KYC approval/rejection queue with encrypted document inspection & download, Razorpay payout settlement, user suspension/provisioning, and immutable `AuditLog` trails.

### 6. Authentication & Password Recovery Engine
- JWT access + refresh tokens (`bcryptjs` password hashing).
- **3-Step Forgot Password Flow** across both Member Login (`/auth`) and Partner Sign In (`/partners`):
  1. Send 6-digit OTP via `POST /api/auth/forgot-password` (branded HTML email via Nodemailer SMTP or safe local preview).
  2. Verify OTP via `POST /api/auth/verify-reset-otp`.
  3. Update password via `POST /api/auth/reset-password` (prevents reusing the old password, revokes prior refresh tokens, and ensures old credentials immediately fail with `401`).

---

## Tech Stack & Project Structure

- **Frontend (`client/`)**: React 19, Vite 6 (route lazy loading + manual chunk splitting), Tailwind CSS v4, Lucide Icons, Recharts, jsPDF, html2canvas, html5-qrcode, Socket.io Client.
- **Backend (`server/`)**: Node.js (ESM), Express 4, MongoDB + Mongoose 8, Socket.io 4, JWT (`jsonwebtoken`), `bcryptjs`, AWS SDK (`@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`), Nodemailer, QRCode, Gemini AI (`GEMINI_API_KEY`).

```text
aetheria-events/
├── client/                  # React + Vite + Tailwind v4 frontend
│   ├── public/              # Static images & favicon.svg
│   ├── src/
│   │   ├── components/      # BrandLogo, ForgotPasswordModal, SeatMapPicker, Charts, Drawers
│   │   ├── context/         # AuthContext, ThemeContext, SocketContext, CurrencyContext, ToastContext
│   │   ├── pages/           # Landing, Explore, EventDetail, Checkout, Auth, Partners, Profile & Role Dashboards
│   │   ├── services/        # Fetch API wrapper & file download helpers
│   │   └── utils/           # Formatting, upload validation, PDF generators
│   └── vite.config.js       # Dev proxy + Rollup manualChunks optimization
├── server/                  # Express + Mongoose + Socket.io backend
│   ├── src/
│   │   ├── config/          # env.js, db.js
│   │   ├── constants/       # RBAC roles & permission matrix
│   │   ├── controllers/     # auth, event, ticket, payment, vendor, staff, interaction, admin, ai
│   │   ├── middleware/      # JWT protect, authorize, requireVerifiedPartner, errorHandler
│   │   ├── models/          # User, DocumentRecord, Event, Ticket, Payment, VendorTask, Poll, AuditLog, etc.
│   │   ├── routes/          # Express API route modules (/api/*)
│   │   ├── seeds/           # seedData.js (optional local demo seeding)
│   │   └── services/        # aiService, emailService, documentStorageService, qrService, tokenService
│   └── tests/
│       └── platform.test.mjs # End-to-end automated integration tests (node --test)
├── .env.example             # Environment variable template (safe to commit)
├── .gitignore               # Ignores .env secrets, node_modules, dist, and local storage
└── package.json             # Root workspace scripts
```

---

## Storage & Security Architecture (AWS S3 + MongoDB + AES-256-GCM)

1. **Upload Constraints**: Strictly rejects files over **1 MB** or non-JPEG/PNG/PDF MIME signatures (`validateAndDecodeUpload`).
2. **S3 Bucket + MongoDB Record**:
   - Uploaded documents and media are stored in AWS S3 (`AWS_S3_BUCKET`) and recorded inside MongoDB (`DocumentRecord` collection and `User.kycDocuments`) with `s3Bucket`, `s3Key`, `s3Url` (`https://<bucket>.s3.<region>.amazonaws.com/<key>`), `s3Uri`, `downloadUrl` (`/api/auth/documents/:id/download`), and `sha256Checksum`.
   - Sensitive KYC files use **AES-256-GCM** envelope encryption + S3 `SSE-AES256`.
   - If the IAM user lacks `s3:PutObject`, uploads automatically fall back to an encrypted local vault (`server/storage/`) and surface an explicit warning so the app stays operational during local testing.
3. **Authenticated Downloads**: Both `GET /api/auth/kyc-documents/:userId/:docId/download` and `GET /api/auth/documents/:id/download` stream decrypted attachments (`Content-Disposition: attachment`) exclusively to the document owner or Super Admin (or generate 10-minute S3 presigned URLs via `?presigned=true`).

---

## Environment Configuration (`.env`)

Copy `.env.example` to `server/.env` (and root `.env` if needed). **Never commit `.env` or `server/.env` to GitHub.**

| Variable | Description | Free Test Setup |
| --- | --- | --- |
| `PORT` | Backend API port (default `5050`) | `5050` |
| `NODE_ENV` | `development` or `production` | `development` |
| `MONGO_URI` | MongoDB connection string | Free MongoDB Atlas M0 cluster (`mongodb+srv://...`) |
| `JWT_ACCESS_SECRET` | Secret signing access JWTs | Generate 32+ char random string |
| `JWT_REFRESH_SECRET` | Secret signing refresh JWTs | Generate separate 32+ char random string |
| `CLIENT_URL` | Frontend origin for CORS | `http://localhost:5173` |
| `GEMINI_API_KEY` | Google Gemini API key | Free key from Google AI Studio (`aistudio.google.com`) |
| `RAZORPAY_KEY_ID` | Razorpay API Key ID | Free Razorpay Test Mode key (`rzp_test_...`) |
| `RAZORPAY_KEY_SECRET` | Razorpay API Key Secret | Razorpay Test Mode secret |
| `RAZORPAY_WEBHOOK_SECRET` | Secret verifying `POST /api/payments/webhook` | Configure with `ngrok http 5050` in Razorpay Test Webhooks |
| `AWS_REGION` | AWS S3 bucket region | e.g. `ap-south-1` |
| `AWS_ACCESS_KEY_ID` | IAM user access key | AWS Free Tier IAM user with `s3:PutObject`, `s3:GetObject`, `s3:DeleteObject` |
| `AWS_SECRET_ACCESS_KEY` | IAM user secret key | IAM secret key |
| `AWS_S3_BUCKET` | Target S3 bucket name | e.g. `eventra-docs` |
| `DOCUMENT_ENCRYPTION_KEY` | 32-byte key for AES-256-GCM KYC encryption | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM` | Nodemailer SMTP settings | Leave blank for local preview mode, or use **Ethereal Email** (`smtp.ethereal.email`) / **Gmail App Password** (`smtp.gmail.com:465`) |
| `SEED_*_EMAIL` / `SEED_*_PASSWORD` | Account credentials used by `npm run seed` and `npm test` | Stored strictly in `.env`, never hardcoded in UI |

---

## Local Setup & Commands

```bash
# 1. Install dependencies across root, server, and client
npm run install:all

# 2. Configure environment variables inside server/.env (based on .env.example)

# 3. Start backend API (port 5050) + frontend Vite dev server (port 5173) together
npm run dev

# 4. Build optimized production frontend bundle (outputs to client/dist/)
npm run build

# 5. Run full isolated backend integration test suite (12+ tests, uses ephemeral test DB)
npm test

# Optional: Seed sample Indian events and role accounts into DB (uses SEED_* vars from server/.env)
npm run seed
```

---

## How to Upload to GitHub

Before pushing, verify `.gitignore` is committed and **no `.env` secrets or `node_modules/` appear in `git status`**.

### Step 1: Initialize Git & Verify Ignored Files
```bash
cd path/to/aetheria-events
git init
git status
```
Confirm that `.env`, `server/.env`, `node_modules/`, `client/dist/`, and `server/storage/` do **NOT** show up under untracked files. (If any `.env` file appears, ensure `.gitignore` is saved in the repository root and run `git rm --cached server/.env` without deleting the local file.)

### Step 2: Create Initial Commit
```bash
git add .
git commit -m "feat: complete Eventra India event, ticketing, S3 storage, and AI platform"
git branch -M main
```

### Step 3: Create a GitHub Repository & Push
1. Open [GitHub](https://github.com/new) and create a new empty repository (for example, `eventra-india`), without initializing a second `README` or `.gitignore`.
2. Link the remote and push `main`:
```bash
git remote add origin https://github.com/<your-username>/eventra-india.git
git push -u origin main
```

### Step 4: Verify on GitHub
Open your repository on GitHub and confirm:
- `README.md`, `client/`, `server/`, `.env.example`, and `.gitignore` are present.
- Neither `server/.env` nor `.env` was uploaded.
- Rotate any previously exposed API keys before switching to production deployment.
