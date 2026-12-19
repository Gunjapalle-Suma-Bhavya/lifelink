# LifeLink — Blood Donation & Hospital Coordination Platform

> **"Every Drop Counts. Every Donor Matters."**  
> Connecting blood donors and hospitals to make blood donation coordination easier, faster and more accessible.

LifeLink is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js + Tailwind CSS + Socket.IO) web application designed to solve urgent blood coordination gaps between verified blood donors, government hospitals, private hospitals, and platform administrators.

---

## Table of Contents
1. [Problem Statement & Overview](#problem-statement--overview)
2. [Features & Functionality](#features--functionality)
3. [Technologies Used](#technologies-used)
4. [Application Architecture](#application-architecture)
5. [Project Structure](#project-structure)
6. [Setup & Installation](#setup--installation)
7. [Running the Application](#running-the-application)
8. [Testing & Verification](#testing--verification)
9. [Known Limitations](#known-limitations)
10. [Screenshots](#screenshots)
11. [AI Development Experience (Code0 VS Code Extension)](#ai-development-experience-code0-vs-code-extension)

---

## Problem Statement & Overview

During medical emergencies, hospitals frequently struggle to quickly identify verified, currently available blood donors nearby without exposing private donor contact details prematurely. At the same time, organizing community blood donation camps and tracking registrations/attendance is often fragmented.

LifeLink centralizes both workflows on one platform:
1. **Emergency Blood Requests:** Verified hospitals create urgent requests, search verified and available donors by blood group & geographic proximity, dispatch individual requests, protect donor privacy until acceptance, and officially confirm completed donations.
2. **Blood Donation Campaigns:** Hospitals create and publish blood donation camps, automatically notify eligible nearby donors in real time, and manage participant interest and attendance.

---

## Features & Functionality

### 1. Donor Portal (`/donor`)
- **Account Registration & Profile Management:** Register and maintain personal profile details (`gender`, `dateOfBirth`, `bloodGroup`, `lastDonationDate`, address, city/district/state, and GeoJSON `[longitude, latitude]` coordinates via manual input or browser GPS).
- **Blood Group Verification Upload:** Upload diagnostic lab reports (`PDF`, `JPG`, `PNG`, `WEBP` up to 5 MB) stored privately for administrator review (`Pending`, `Verified`, `Rejected`).
- **Availability Management:** One-click toggle between `Available` and `Temporarily Unavailable`.
- **Emergency Request Handling:** View incoming hospital requests (hospital details, blood group, units, urgency, department, required date) and **Accept**, **Reject**, or **Withdraw** responses with an optional message.
- **Nearby Blood Donation Campaigns:** Search upcoming camps by location, inspect distance from donor coordinates, register interest (`I'm Interested`), or cancel registration.
- **Real-Time Notifications & History:** Receive live Socket.IO alerts and review complete request responses, official hospital-confirmed donations, and registered campaigns.

### 2. Hospital Portal (`/hospital`)
- **Government & Private Hospital Onboarding:** Register with hospital type (`Government` / `Private`), official registration number, coordinates, and mandatory registration certificate upload.
- **Verification Gate:** Unverified hospitals cannot publish emergency requests or campaigns until approved by an administrator.
- **Emergency Blood Requests & Donor Matching:** Create blood requests (`Critical`, `High`, `Normal`), discover **verified + available + active** donors matching the requested blood group, view distance and masked phone numbers, and dispatch requests to selected donors.
- **Privacy-Preserving Response & Donation Tracking:** Donor phone/email are masked until the donor accepts; once accepted, hospitals confirm donated units (`unitsDonated`), updating request status (`Partially Fulfilled` / `Fulfilled`) and recording official `DonationHistory`.
- **Campaign Management:** Create drafts or publish camps, edit details, cancel camps, notify nearby donors within a configurable radius (`radiusKm`), and mark participant attendance (`Not Marked`, `Attended`, `Did Not Attend`).

### 3. Administrator Portal (`/admin/login` & `/admin`)
- **Restricted Admin Access:** Administrator signup is blocked on public routes (`403` without `ADMIN_PROVISION_KEY`), while signed-in administrators can provision additional admins from inside the **Admin Team** tab.
- **12-KPI Platform Overview:** Track total/verified/pending donors and hospitals, emergency requests, accepted responses, completed donations, campaigns, and registrations.
- **Document Verification & Account Control:** Securely preview/download donor blood group reports and hospital licenses, approve or reject verifications with notes, and suspend/reactivate accounts.
- **Platform Monitoring & Audit Trail:** Monitor all emergency requests, campaigns, campaign participants, confirmed donations, and immutable `auditlogs` of administrative actions.

### 4. Platform-Wide Capabilities
- **Per-Tab Isolated Authentication:** JWT tokens are stored in `sessionStorage`, allowing Donor, Hospital, and Admin portals to stay open simultaneously in separate browser tabs across refreshes without overwriting each other's session.
- **Real-Time Updates:** Authenticated Socket.IO rooms (`user:<userId>`) push instant notifications for dispatches, acceptances, verifications, camp announcements, and confirmed donations.

---

## Technologies Used

- **Frontend:** React 19, Vite 8, Tailwind CSS v4, React Router v7, Lucide React, Socket.IO Client
- **Backend:** Node.js, Express 5, Mongoose 9, JSON Web Tokens (`jsonwebtoken`), `bcryptjs`, Multer (private file uploads), Socket.IO, Helmet, CORS, `dotenv`
- **Database:** MongoDB Atlas / MongoDB (with `mongodb-memory-server` fallback for automated tests)
- **Testing & Quality:** Node built-in test runner (`node --test`), `oxlint`, Vite production bundler

---

## Application Architecture

```text
+-----------------------------------------------------------------------+
|                       React 19 + Vite Frontend                        |
|  Landing / Auth Pages  |  Donor / Hospital / Admin Dashboards         |
|  LifeLinkContext (State + REST Client + Socket.IO Client)             |
|  Per-Tab JWT stored in sessionStorage                                 |
+-----------------------------------+-----------------------------------+
                                    |  HTTP (/api/*) & WebSocket (/socket.io)
                                    v  (Proxied by Vite in development)
+-----------------------------------------------------------------------+
|                    Node.js + Express 5 + Socket.IO                    |
|  Security: Helmet, CORS, Multer 5MB Doc Filter, Centralized Errors    |
|  Auth Middleware: protect (JWT) -> authorize(role) -> Verified Check  |
|  Routes: /auth  /donor  /hospital  /admin  /documents  /notifications |
+-----------------------------------+-----------------------------------+
                                    |  Mongoose 9 ODM + 2dsphere/Unique Indexes
                                    v
+-----------------------------------------------------------------------+
|                     MongoDB Atlas (db: lifelink)                      |
|  users | donors | hospitals | bloodrequests | requestresponses        |
|  campaigns | campaignparticipants | notifications | donationhistory   |
|  auditlogs                                                            |
+-----------------------------------------------------------------------+
```

### Core Collection Relationships
- `User` `1 ─── 1` `Donor` / `Hospital`
- `Hospital` `1 ─── *` `BloodRequest` `1 ─── *` `RequestResponse` `* ─── 1` `Donor`
- `Hospital` `1 ─── *` `Campaign` `1 ─── *` `CampaignParticipant` `* ─── 1` `Donor`
- `BloodRequest` `1 ─── *` `DonationHistory` (`Donor` + `Hospital` + `confirmedBy` Admin/Hospital `User`)
- Compound unique indexes on `RequestResponse ({ requestId, donorId })` and `CampaignParticipant ({ campaignId, donorId })` prevent duplicate responses and registrations.

---

## Project Structure

```text
LifeLink/
├── backend/
│   ├── src/
│   │   ├── config/db.js             # MongoDB connection, URI normalization & test fallback
│   │   ├── middleware/              # JWT auth, RBAC, Multer private uploads
│   │   ├── models/                  # 10 Mongoose schemas + 2dsphere/unique indexes
│   │   ├── routes/                  # Auth, Donor, Hospital, Admin, Documents, Notifications, Public
│   │   ├── seed/                    # Database seeding & primary admin bootstrap
│   │   ├── services/                # Socket.IO real-time notification service
│   │   ├── utils/geo.js             # Haversine distance, GeoJSON validation & phone masking
│   │   ├── app.js                   # Express app setup & centralized error handling
│   │   └── server.js                # HTTP + Socket.IO bootstrap
│   ├── tests/workflow.test.js       # End-to-end SRS workflow integration tests
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/common/       # Layout, Logo, Badges, Modals, Notifications, Toasts
│   │   ├── context/LifeLinkContext.jsx
│   │   ├── pages/                   # Landing, Login, Admin Login, Registration & Dashboards
│   │   ├── services/api.js          # Per-tab sessionStorage JWT fetch client
│   │   └── utils/helpers.js         # Formatting, distance, document file validation
│   └── vite.config.js               # /api and /socket.io proxy to backend
├── docs/screenshots/                # Application UI screenshots
├── start-dev.js                     # Unified root dev launcher (backend + frontend)
└── package.json                     # Root scripts (`npm run dev`, tests, build)
```

---

## Setup & Installation

### Prerequisites
- **Node.js** v18+ and **npm**
- A **MongoDB Atlas** URI (or set `USE_MEMORY_DB=true` in `backend/.env` for zero-setup in-memory testing)

### 1. Clone the Repository
```bash
git clone https://github.com/Gunjapalle-Suma-Bhavya/lifelink.git
cd lifelink
```

### 2. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and set your `MONGO_URI`, `JWT_SECRET`, and admin bootstrap values:
```bash
cp backend/.env.example backend/.env
```
*(Never commit `backend/.env`; it is ignored by `.gitignore`.)*

### 3. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

---

## Running the Application

### Option A — Run Backend & Frontend Together (Recommended)
From the repository root:
```bash
npm run dev
```

### Option B — Run in Separate Terminals
```bash
# Terminal 1 — Backend API & Socket.IO (http://localhost:5000)
cd backend
npm run dev

# Terminal 2 — React + Vite Frontend (http://localhost:5173)
cd frontend
npm run dev
```

### Access URLs & Demo Accounts
- **Web App:** `http://localhost:5173`
- **Health Check:** `http://localhost:5000/api/health`
- **Donor / Hospital Login (`/login`):** Includes one-click demo accounts (e.g., `aarav.donor@lifelink.org` / `donor123`, `bloodbank@citygeneral.gov.in` / `hospital123`).
- **Administrator Login (`/admin/login`):** Uses the seeded administrator configured via `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD` (default demo: `sumabhavya@lifelink.org` / `bhavya@12345`).

---

## Testing & Verification

### Automated Backend Workflow Tests
Runs an isolated end-to-end suite against `mongodb-memory-server` covering URI normalization, all 10 collections, blocked public admin signup, donor validation & duplicate conflict (`409`), document upload, admin verifications, today/past emergency request date validation, masked donor matching, donation confirmation bounds, campaigns, attendance, audit logs, and admin team provisioning:
```bash
cd backend
npm test
```
Observed result after latest edits: **4/4 tests passing, 0 failures**.

### Frontend Production Build Verification
```bash
cd frontend
npm run build
```
Observed result after latest edits: **Vite production build succeeded cleanly (`dist/` generated with 0 errors)**.

---

## Known Limitations

- **Local Private Upload Storage:** Verification documents are stored locally on disk under `backend/uploads/private/` with metadata in MongoDB rather than a cloud object store (e.g., S3 or Cloudinary signed URLs). Ephemeral hosting disks will not persist uploaded files across restarts without external storage.
- **In-App Notifications Only:** Emergency request alerts, verification updates, and campaign announcements are delivered in-app (MongoDB + Socket.IO). External SMS/email notification providers are not integrated in this MVP.
- **Exact Blood-Group Matching in MVP:** Donor discovery filters on exact ABO/Rh blood group (`A+` through `O-`) plus verification and availability status. Clinical compatibility and component-level cross-matching must still be confirmed by the hospital blood bank.
- **No List Pagination or Multi-Document Transactions:** Endpoints currently return unpaginated lists suitable for small-to-medium datasets, and donation confirmation updates do not require MongoDB replica-set transactions so standalone/in-memory MongoDB instances work out of the box.
- **Demo Reset Behavior:** Clicking "Reset Demo Data" in the UI reloads live workspace data from MongoDB rather than wiping and re-seeding user-created records.

---

## Screenshots

### Landing Page
![LifeLink Landing Page](docs/screenshots/landing-page.png)

### Donor Dashboard
![Donor Dashboard](docs/screenshots/donor-dashboard.png)

### Hospital Dashboard
![Hospital Dashboard](docs/screenshots/hospital-dashboard.png)

### Administrator Dashboard
![Administrator Dashboard](docs/screenshots/admin-dashboard.png)

---

## AI Development Experience (Code0 VS Code Extension)

During development and review of LifeLink, I used the **Code0 VS Code Extension (`frigga.code0`)** to inspect the full-stack architecture, harden form and API validation, audit Mongoose schemas, and debug end-to-end workflows. Rather than accepting AI output blindly, every suggestion was reviewed against the live codebase, refined where edge cases were found, and verified via automated tests (`npm test`), production builds (`npm run build`), and browser testing.

### Task 1 — Full-Stack Codebase & Architecture Analysis
- **Prompt Used:** Read-only inspection of the frontend (`React`, `LifeLinkContext`, routing), backend (`Express`, middleware, routes), 10 MongoDB models, JWT/RBAC flow, end-to-end emergency blood request flow, and architectural gaps.
- **How Code0 Helped:** Mapped every route group, Mongoose schema relationship, JWT authentication pipeline, and Socket.IO flow, and produced a structured list of architectural, validation, security, and consistency gaps (`client/backend` parity, missing validation bounds, schema/index improvements).
- **What I Independently Verified:** Cross-checked all reported file paths and symbols (`LifeLinkContext.jsx`, `auth.js`, `hospitalRoutes.js`, `donorRoutes.js`, `adminRoutes.js`, and all 10 model files) and prioritized safe, non-breaking validation and index fixes for subsequent tasks.
- **Final Outcome:** Established a clear architectural baseline and actionable backlog for form validation, API hardening, schema bounds, and workflow debugging.

<details>
<summary>View detailed Task 1 architecture findings</summary>

- **Frontend:** `main.jsx` -> `App.jsx` (`ProtectedRoute`) -> `LifeLinkContext.jsx` -> `api.js` (`sessionStorage` JWT) -> Vite `/api` and `/socket.io` proxy (`vite.config.js`).
- **Backend:** `server.js` -> `app.js` (Helmet, CORS, JSON/URL-encoded parsers, health check, centralized error handler) -> 7 route modules (`/auth`, `/donor`, `/hospital`, `/admin`, `/public`, `/notifications`, `/documents`).
- **Key Gaps Identified:** Weak registration password length (`6` chars), inconsistent mobile/email checks, missing unit/date bounds on emergency blood requests, unvalidated GeoJSON coordinate ranges, and missing non-unique query indexes (`donorId`, `requestId`).

</details>

### Task 2 — Donor Registration Form Validation (Frontend & Backend)
- **Prompt Used:** Review the Donor Registration form (`DonorRegisterPage.jsx`), verify required-field validation (email, mobile number, password, confirm password, blood group), and show meaningful error messages without altering the UI design.
- **How Code0 Helped:** Added consistent client-side and server-side validation rules (full name `2–100` chars, email format & `<= 254` length, 10-digit Indian mobile numbers with optional `+91` normalized to `+91xxxxxxxxxx`, required blood group selection, and `8–128` char passwords with at least one letter and one number) plus HTML form constraints (`minLength`, `maxLength`, `autoComplete`, `inputMode`, `required`).
- **What I Independently Verified:** Reviewed the diff in `frontend/src/pages/DonorRegisterPage.jsx` and `backend/src/routes/authRoutes.js`, verified the UI layout stayed intact, updated `backend/tests/workflow.test.js` for the required `bloodGroup` field, and ran `npm run build` (frontend) and `npm test` (backend).
- **Final Outcome:** Invalid donor signups are caught immediately with clear inline errors on the frontend and enforced identically on the backend.

### Task 3 — Donor Registration API Hardening & Error Handling
- **Prompt Used:** Audit `POST /api/auth/register/donor` for request validation, duplicate email handling, password hashing, MongoDB errors, and HTTP status codes without modifying unrelated APIs.
- **How Code0 Helped:** Added `dateOfBirth` and `gender` validation, duplicate-email handling (`409 Conflict` for both pre-check and MongoDB `11000` race conditions), `ValidationError`/`CastError` mapping to `400 Bad Request`, `User`/`Donor` rollback if donor profile creation fails mid-request, and `try/catch` isolation around admin notifications.
- **What I Independently Verified:** Added and ran the `validates donor registration and returns duplicate-email conflict` test in `backend/tests/workflow.test.js` confirming `400` and `409` responses, `bcryptjs` hashing, and rollback safety.
- **Final Outcome:** `POST /api/auth/register/donor` handles malformed payloads, duplicate emails, and partial-write failures cleanly across 4 passing test cases.

### Task 4 — Donor & Hospital Mongoose Schema Review
- **Prompt Used:** Audit `Donor.js` and `Hospital.js` schemas for required fields, types, validation rules, unique constraints, relationships, and potential database issues without deleting existing data or creating duplicate models.
- **How Code0 Helped:** Identified missing GeoJSON coordinate cardinality/range validation (`[-180, 180]`, `[-90, 90]`), missing string `maxlength` bounds, missing query indexes, and risks around modifying unique constraints on live collections containing existing records.
- **What I Independently Verified:** Implemented the **safe, non-breaking** schema improvements in `backend/src/utils/geo.js`, `Donor.js`, `Hospital.js`, `RequestResponse.js`, `CampaignParticipant.js`, and `DonationHistory.js` (coordinate range validation, `maxlength` limits, and non-unique query indexes like `Hospital.registrationNumber`, `RequestResponse.donorId`, `CampaignParticipant.donorId`, and `DonationHistory.requestId`) while intentionally avoiding destructive unique-index additions on existing live Atlas documents.
- **Final Outcome:** Invalid GeoJSON coordinates can no longer trigger `2dsphere` MongoDB server crashes, query paths are properly indexed, and existing MongoDB Atlas data remains 100% compatible.

### Task 5 — Workflow Debugging & Edge-Case Resolution
- **Prompt Used:** Trace donor registration, login, hospital registration, and emergency blood request workflows end-to-end; identify frontend, backend, and MongoDB errors; and fix edge cases without rewriting the application.
- **How Code0 Helped:** Caught an orphaned rollback block in `authRoutes.js`, enforced real uploaded registration files (`req.file`) and stronger validation on `POST /api/auth/register/hospital` + `HospitalRegisterPage.jsx`, added type guards on `POST /api/auth/login`, enforced blood-group matching during request dispatch, and added integer/remaining-unit checks on `POST /api/hospital/responses/:responseId/confirm-donation`.
- **What I Independently Verified & Refined:** While testing Code0's fixes against real UI workflows, I caught and fixed several subtle regressions before finalizing:
  - Fixed `POST /api/hospital/requests` rejecting **today's date** (`YYYY-MM-DD` parsed as midnight UTC `<= new Date()`) so same-day emergency requests succeed (`201`) while past dates still return `400`.
  - Fixed `unitsDonated === 0` silently falling back to `bloodReq.unitsRequired` via `||` in `confirm-donation`, ensuring `0` returns `400`.
  - Added full client-side validation & corrected placeholders (`Min. 8 characters`, `+91 98450 22974`) in `HospitalRegisterPage.jsx`, dynamic date defaults and failure-safe modal handling in `HospitalDashboard.jsx`, and global `ValidationError`/`CastError`/`11000` handling in `app.js`.
  - Replaced a static `mongodb+srv://...mongodb.net` dummy test string in `workflow.test.js` with a dynamic `.example.invalid` test fixture after GitHub Secret Scanning flagged it as a false positive.
- **Final Outcome:** All 4 end-to-end workflow tests (`cd backend && npm test`) and the frontend production build (`cd frontend && npm run build`) pass with zero errors, and all 4 role dashboards were verified live against MongoDB Atlas.
