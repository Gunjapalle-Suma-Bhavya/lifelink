# LifeLink — Blood Donation & Hospital Coordination Platform

> **"Every Drop Counts. Every Donor Matters."**  
> Connecting blood donors and hospitals to make blood donation coordination easier, faster and more accessible.

LifeLink is a full-stack **MERN** (MongoDB, Express.js, React.js, Node.js + Tailwind CSS + Socket.IO) platform connecting blood donors, government hospitals, private hospitals, and administrators across two primary workflows:
1. **Emergency Blood Requests:** Verified hospitals search for eligible, verified donors by blood group & proximity, dispatch individual requests, and confirm completed donations.
2. **Blood Donation Campaigns:** Hospitals organize donation camps, notify nearby donors, and track participant interest and attendance.

---

## Tech Stack
- **Frontend:** React 19, Vite, Tailwind CSS v4, React Router, Lucide Icons, Socket.IO Client
- **Backend:** Node.js, Express 5, Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, Multer (private document storage), Socket.IO, Helmet, CORS
- **Database:** MongoDB / MongoDB Atlas (`users`, `donors`, `hospitals`, `bloodrequests`, `requestresponses`, `campaigns`, `campaignparticipants`, `notifications`, `donationhistory`, `auditlogs`)

---

## Project Structure
```text
LifeLink/
├── backend/
│   ├── src/
│   │   ├── config/db.js             # MongoDB connection & URI normalization
│   │   ├── middleware/              # JWT auth, RBAC, Multer private uploads
│   │   ├── models/                  # 10 Mongoose schemas + 2dsphere/unique indexes
│   │   ├── routes/                  # Auth, Donor, Hospital, Admin, Documents, Notifications, Public
│   │   ├── seed/                    # Database seeding & primary admin bootstrap
│   │   ├── services/                # Socket.IO real-time notification service
│   │   └── server.js
│   ├── tests/workflow.test.js       # End-to-end SRS Section 13 workflow tests
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/common/       # Layout, Logo, Badges, Modals, Notifications, Toasts
│   │   ├── context/LifeLinkContext.jsx
│   │   ├── pages/                   # Landing, Auth, Donor, Hospital, Admin portals
│   │   └── services/api.js          # Per-tab isolated sessionStorage JWT client
│   └── vite.config.js               # /api and /socket.io proxy to backend
└── package.json                     # Root launcher (`npm run dev`)
```

---

## Getting Started

### 1. Configure Environment Variables
Copy `backend/.env.example` to `backend/.env` and set your MongoDB connection string and secrets:
```bash
cp backend/.env.example backend/.env
```

### 2. Install Dependencies
```bash
cd backend && npm install
cd ../frontend && npm install
```

### 3. Run Both Backend & Frontend
From the repository root:
```bash
npm run dev
```
Or run separately:
```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

### 4. Run Automated Backend Tests
```bash
cd backend
npm test
```


---

## Project Analysis & Architecture Review Log

### Prompt 1 — Full-Stack Codebase & Architecture Analysis

> Analyze my existing LifeLink project (frontend, backend, MongoDB models, APIs, authentication, and overall architecture).
>
> I have already implemented the application. I want to understand how the existing code is organized and how the frontend, backend, and database work together.
>
> Please inspect the project and explain:
> 1. The frontend folder structure, main pages, components, routing, state management, and API communication.
> 2. The backend folder structure, server setup, middleware, routes, and API organization.
> 3. The MongoDB/Mongoose models, their fields, and relationships.
> 4. The authentication and authorization flow, including JWT and role-based access.
> 5. How an important workflow, such as a hospital creating an emergency blood request and a donor responding to it, works end to end.
> 6. Any architectural issues, duplicated code, missing validations, security concerns, performance problems, or areas that could be improved.
>
> Do not modify, create, or delete any files. This is a read-only analysis.
>
> At the end, provide a clear summary of the current architecture, the important file paths, the issues you found, and the improvements you recommend.

#### Response

#### Architecture Overview

LifeLink is a three-tier MERN application:

- **Frontend:** React 19, Vite, Tailwind CSS
- **Backend:** Express 5, Node.js, Socket.IO
- **Database:** MongoDB with Mongoose
- **Authentication:** JWT with role-based authorization
- **Real-time notifications:** Socket.IO

The project is located in `C:\Users\gunja\OneDrive\Desktop\LifeLink`.

No files were modified during this analysis.

#### Frontend Structure

**Entry and routing**

- `frontend/src/main.jsx` mounts the React application.
- `frontend/src/App.jsx` defines browser routes with React Router.
- `LifeLinkProvider` supplies application-wide state.
- `ProtectedRoute` restricts dashboards according to the `currentUser.role`.

Routes:

- `/` — landing page
- `/login` — donor/hospital login
- `/admin/login` — administrator login
- `/register/donor`
- `/register/hospital`
- `/donor`
- `/hospital`
- `/admin`

**React components**

Main dashboards:

- `frontend/src/pages/donor/DonorDashboard.jsx`
- `frontend/src/pages/hospital/HospitalDashboard.jsx`
- `frontend/src/pages/admin/AdminDashboard.jsx`

Shared components in `frontend/src/components/common/`:

- `DashboardLayout.jsx`
- `NotificationBell.jsx`
- `DocumentPreviewModal.jsx`
- `Modal.jsx`
- `Badge.jsx`
- `ToastContainer.jsx`
- `Logo.jsx`

**State management**

`frontend/src/context/LifeLinkContext.jsx` is the central application store.

It manages:

- Current authenticated user and profile
- Donor, hospital and admin workspaces
- Blood requests and responses
- Campaigns and participants
- Notifications
- Donation history
- Audit logs
- Login and registration
- REST and Socket.IO communication

**API communication**

`frontend/src/services/api.js` provides `apiRequest`.

It:

- Reads the JWT from `sessionStorage`
- Sends `Authorization: Bearer <token>`
- Supports JSON and `FormData`
- Parses API responses
- Converts failed responses into JavaScript errors

`frontend/vite.config.js` proxies:

- `/api` to `http://127.0.0.1:5000`
- `/socket.io` to the backend with WebSocket support

This means browser requests use relative paths in development and reach Express through Vite.

#### Backend Structure

**Startup**

`backend/src/server.js`:

1. Loads environment variables
2. Connects to MongoDB
3. Seeds an empty database
4. Ensures the primary administrator exists
5. Creates the Express application
6. Initializes HTTP and Socket.IO servers
7. Starts the API server on port `5000`

**Express configuration**

`backend/src/app.js` registers:

- Helmet security headers
- CORS
- JSON and URL-encoded parsers
- API route groups
- Health endpoint
- 404 handler
- Centralized error handling

**Route groups**

| Prefix | File | Purpose |
| :--- | :--- | :--- |
| `/api/auth` | `authRoutes.js` | Registration and login |
| `/api/donor` | `donorRoutes.js` | Donor profile, requests and campaigns |
| `/api/hospital` | `hospitalRoutes.js` | Requests, matching, campaigns and donations |
| `/api/admin` | `adminRoutes.js` | Verification and platform management |
| `/api/public` | `publicRoutes.js` | Public statistics and campaigns |
| `/api/notifications` | `notificationRoutes.js` | Notification operations |
| `/api/documents` | `documentRoutes.js` | Protected document access |

There are no separate controller files. Route files contain validation, database operations and response generation.

#### MongoDB Models

The Mongoose models are in `backend/src/models/`.

**Core account models**

- **`User.js`**: Unique email, password hash, mobile number, role (`donor`, `hospital`, or `admin`), account status, email verification state
- **`Donor.js`**: One-to-one reference to `User`, blood group, address and GeoJSON location, verification document metadata, verification status, availability, notification preferences, last donation date
- **`Hospital.js`**: One-to-one reference to `User`, hospital name and type, registration number, address and GeoJSON location, registration document metadata, verification status, verifying administrator

**Operational models**

- **`BloodRequest.js`**: hospital, blood group, units, urgency, date, department and status
- **`RequestResponse.js`**: donor/request relationship, response status and completion status
- **`Campaign.js`**: hospital campaign details and venue
- **`CampaignParticipant.js`**: donor/campaign relationship and attendance
- **`DonationHistory.js`**: confirmed request, donor, hospital and unit details
- **`Notification.js`**: recipient, message and read state
- **`AuditLog.js`**: administrative actions and target user

**Database relationships**

```text
User 1 ─ 1 Donor
User 1 ─ 1 Hospital
Hospital 1 ─ * BloodRequest
BloodRequest 1 ─ * RequestResponse
Donor 1 ─ * RequestResponse
Hospital 1 ─ * Campaign
Campaign 1 ─ * CampaignParticipant
Donor 1 ─ * CampaignParticipant
BloodRequest 1 ─ * DonationHistory
Hospital 1 ─ * DonationHistory
Donor 1 ─ * DonationHistory
```

The `requestresponses` collection has a unique `{ requestId, donorId }` index. The `campaignparticipants` collection has a unique `{ campaignId, donorId }` index.

#### Authentication and Authorization

`backend/src/middleware/auth.js` provides:

- `protect`: verifies JWT and loads the database user
- `authorize(...roles)`: verifies the requested role
- `requireVerifiedHospital`: verifies the hospital profile

Passwords are hashed using `bcryptjs`. JWTs contain the user ID and role and expire after seven days by default.

The frontend stores the JWT in `sessionStorage`, preventing the legacy shared-token behavior but remaining accessible to JavaScript.

#### Complete Request Flow

Example blood-request workflow:

1. A hospital submits the request through `HospitalDashboard.jsx`.
2. `LifeLinkContext` calls `POST /api/hospital/requests`.
3. Vite forwards it to Express.
4. `protect` validates the JWT.
5. `authorize('hospital')` confirms the role.
6. `requireVerifiedHospital` confirms verification.
7. `BloodRequest.create()` writes MongoDB.
8. The hospital selects donors.
9. `RequestResponse.insertMany()` creates donor/request records.
10. `Notification.insertMany()` stores notifications.
11. Socket.IO emits `notification:new` to the donor's user room.
12. The donor accepts or rejects through `/api/donor/requests/:responseId/respond`.
13. The hospital confirms units through `/api/hospital/responses/:responseId/confirm-donation`.
14. Mongoose updates the request, response and donation history.

#### Architectural Issues

- `LifeLinkContext.jsx` is too broad: state, API operations, authentication, data normalization and Socket.IO are all in one file.
- All three dashboards are large monolithic components.
- Business logic is embedded inside route files rather than controllers/services.
- Frontend `mockData.js` contains substantial legacy seed data that is mostly unused and can drift from MongoDB.
- Blood-group constants and distance/masking logic are duplicated between frontend and backend.
- Data is frequently loaded through full collection reads and filtered in JavaScript.
- The application reloads complete role workspaces after many mutations.
- No controllers, repositories or API schema-validation layer are present.
- Campaign, hospital and admin lists do not have pagination.
- Upload metadata is stored in MongoDB while files are stored on disk, but cleanup and integrity management are absent.
- “Reset Demo Data” only refreshes live data; it does not reset MongoDB.

#### Missing Functionality

- Password reset and account recovery
- Real email verification
- Refresh tokens and token revocation
- Login rate limiting
- API pagination
- Search indexes or server-side filtering for large datasets
- Blood-inventory and cross-hospital stock management
- Request expiration automation
- Transactional donation/campaign registration workflows
- Email/SMS notification delivery
- Blood compatibility validation between requests and selected donors
- Document content/signature validation
- API documentation
- Frontend test suite
- Production environment separation

#### Important Validation Gaps

- Email and mobile formats are not validated consistently.
- Passwords require only six characters.
- Birth dates and last-donation dates are not checked for future or unrealistic values.
- Coordinates are not range-validated.
- Blood-request units are not integer or upper-bound checked.
- Required dates are not enforced as future dates.
- Campaign times are not validated for correct ordering.
- Campaign limits are vulnerable to concurrent registration races.
- Donation units are not checked against remaining request units.
- Unknown Mongoose enum values may be returned as server errors.
- Uploaded documents are validated by extension and MIME type but not file contents.

#### Security Considerations

- The JWT secret has an unsafe development fallback.
- Seed and demo credentials are exposed in frontend and environment files.
- Public admin setup uses an application setup key rather than a stronger bootstrap process.
- No login throttling or brute-force protection exists.
- Hospital registration can store metadata for a document without an uploaded file.
- Private uploads are not antivirus-scanned or integrity-verified.
- JWTs stored in browser storage are vulnerable to XSS.
- CORS defaults to `*` when `CLIENT_ORIGIN` is not configured.
- REST authorization is implemented, but sensitive operations should have finer service-level validation and audit checks.
- Centralized error handling can expose internal messages if not carefully configured.

#### Performance and Data Consistency

- Several routes load and filter complete collections in application memory.
- Missing independent indexes include potential indexes on `RequestResponse.donorId`, `CampaignParticipant.donorId` and `DonationHistory.requestId`.
- Campaign capacity uses count-then-insert, allowing concurrent registrations beyond the limit.
- Donation confirmation updates multiple collections without a MongoDB transaction.
- Donor and hospital registration can leave partial records if a later operation fails.
- Notification fan-out can become expensive for campaigns or major emergency requests.
- The frontend reloads complete workspaces after every mutation, creating unnecessary API traffic.

Overall, the project is a complete MERN MVP with meaningful role workflows and database integration, but it is currently organized more like a functional prototype than a production-ready platform. The highest priorities are atomic transactions, stronger validation, blood compatibility enforcement, explicit security configuration and separation of controllers and dashboard state logic.

---

### Prompt 2 — Donor Registration Form Validation (Frontend & Backend)

> Review my existing Donor Registration form in LifeLink.
>
> Check whether all required fields have proper validation.
>
> Improve validation for email, mobile number, password, confirm password and blood group.
>
> Display meaningful error messages without changing my existing UI design.

#### Response

Updated donor registration validation in:

- `frontend/src/pages/DonorRegisterPage.jsx`
- `backend/src/routes/authRoutes.js`
- `backend/tests/workflow.test.js`

**Changes Applied**

- Added meaningful validation for full name (`2–100` chars), email format & length (`<= 254`), Indian mobile numbers (`10` digits, optionally starting with `+91`), required blood group selection (`A+` through `O-`), password strength (`8–128` characters with at least one letter and one number), and password confirmation, while preserving the existing UI design.
- Added HTML constraints (`minLength`, `maxLength`, `autoComplete`, `inputMode`, `required`) on form inputs.
- Normalized donor mobile numbers to `+91xxxxxxxxxx` on the backend.
- Aligned `backend/tests/workflow.test.js` with the required `bloodGroup` field.

**Verification**

- `npm run build` in `frontend/` passed (`vite build`, 589 ms).
- `npm test` in `backend/` passed (3/3 tests, 0 failures).

---

### Prompt 3 — Donor Registration API Hardening & Error Handling

> Review my existing donor registration API in LifeLink.
>
> Check request validation, duplicate email handling, password hashing and MongoDB errors.
>
> Improve error handling and return appropriate HTTP status codes.
>
> Do not modify unrelated APIs.

#### Response

Updated only the donor registration API (`POST /api/auth/register/donor` in `backend/src/routes/authRoutes.js`) and its workflow tests (`backend/tests/workflow.test.js`).

**Changes Applied**

- Required full name, email, mobile, password, confirm password, and blood group validation (`400`).
- Email normalization (`trim().toLowerCase()`) and format validation (`400`).
- Indian mobile-number validation and `+91` canonicalization (`400`).
- Date of birth (valid date, not in the future) and gender enum validation (`400`).
- Password length (`8–128`) and letter/number complexity validation (`400`).
- Duplicate-email handling (`409 Conflict`) for both pre-check and MongoDB `11000` race conditions.
- Mongoose `ValidationError` and `CastError` mapped cleanly to `400 Bad Request`.
- Automatic `User`/`Donor` rollback if donor profile creation fails mid-request.
- Admin notification errors isolated so notification failures no longer reject a successful registration.

**Verification**

- Added test case `validates donor registration and returns duplicate-email conflict` in `backend/tests/workflow.test.js`.
- `npm test` in `backend/` passed: **4 backend workflow tests, 0 failures**.

---

### Prompt 4 — Donor & Hospital Mongoose Schema Review

> Review my existing Donor and Hospital Mongoose schemas.
>
> Check required fields, data types, validation rules, unique constraints and relationships.
>
> Identify possible database issues and suggest improvements.
>
> Do not delete existing data or create duplicate models.

#### Response

#### Donor Schema (`backend/src/models/Donor.js`)

**Existing fields**
- `userId`: required `ObjectId`, references `User`, `unique`
- `dateOfBirth`: optional `Date`
- `bloodGroup`: enum of eight blood groups or empty string
- `gender`: enum or empty string
- Address fields: `address`, `city`, `district`, `state`
- `location`: nested GeoJSON `Point` with `[longitude, latitude]`
- `verificationDocument`: filename, stored name, type, size, upload date, lab and report ID
- `verificationStatus`: `Pending`, `Verified`, or `Rejected`
- `availability`: `Boolean`
- `lastDonationDate`: optional `Date`
- Campaign and emergency notification preferences

**Validation concerns**
- `dateOfBirth` accepts past or future dates and has no minimum age or upper/lower boundary.
- `bloodGroup` is optional and defaults to `''`, even though emergency matching requires a value.
- `gender` allows an empty string and does not require a value.
- Address and location fields are optional; the default location remains Bengaluru coordinates, so incomplete profiles can appear geographically near Bengaluru.
- GeoJSON coordinates accept any number and do not enforce:
  - Exactly two coordinates
  - Longitude in `[-180, 180]`
  - Latitude in `[-90, 90]`
- `verificationDocument.fileSize` is stored as a display string rather than bytes.
- `verificationDocument.reportId` is generated randomly on the profile route rather than via a schema validator or external format.
- `lastDonationDate` can be future-dated.
- String fields have no maximum lengths.
- `availability` is `Boolean`, which is suitable, while profile UI strings are normalized on the frontend.

**Indexes and relationships**
- `userId` has a unique index.
- A `2dsphere` index supports location queries.
- A compound index exists for `bloodGroup`, `verificationStatus`, `availability`, and `city`.
- Establishes a one-to-one `User`–`Donor` relationship, though Mongoose alone does not enforce `user.role === "donor"`.

#### Hospital Schema (`backend/src/models/Hospital.js`)

**Existing fields**
- `userId`: required `ObjectId`, references `User`, `unique`
- `hospitalName`: required `String`
- `hospitalType`: required enum of `Government` or `Private`
- `registrationNumber`: required `String`
- `officialEmail`: required lowercase `String`
- `mobileNumber`: required `String`
- Address fields: `address`, `city`, `district`, `state`
- `location`: nested GeoJSON `Point`
- `registrationDocument`: original name, stored name, type, size, upload date and issuing authority
- `verificationStatus`: `Pending`, `Verified`, or `Rejected`
- Verification notes, `verifiedBy`, and `verifiedAt`

**Validation concerns**
- `registrationNumber` has no uniqueness constraint or format validation.
- `officialEmail` is not unique at the schema level.
- `mobileNumber` has no format or canonicalization validation.
- Hospital name and address fields have no maximum lengths.
- `location.coordinates` has the same missing GeoJSON range and cardinality validation as `Donor`.
- Verification documents may have metadata without a stored file, integrity hash, or verification expiry.
- `verifiedBy` is optional and only an `ObjectId` reference; the schema cannot ensure the referenced user is an administrator.
- `verifiedAt` can be present when `verificationStatus` is not `Verified` and missing for a `Verified` hospital.
- No business-level validation prevents marking a hospital `Verified` without a document or by an invalid administrator.
- No case-insensitive normalization is configured for `hospitalName`, `registrationNumber`, or address fields.

**Indexes and relationships**
- `userId` has a unique index.
- A `2dsphere` index supports location queries.
- A compound index exists for `verificationStatus`, `hospitalType`, and `city`.

#### Database and Relationship Issues

- **Default coordinates hide missing location data:** Both models default to Bengaluru coordinates, so profiles without coordinates appear to be in Bengaluru.
- **GeoJSON validation is incomplete:** Coordinates should be strictly `[longitude, latitude]` within valid geographic ranges.
- **Registration uniqueness is incomplete:** `User.email` is unique, but `Hospital.registrationNumber` and `Hospital.officialEmail` are not independently enforced at schema level.
- **Role consistency is application-only:** A profile can reference a `User` with a mismatched role unless routes enforce it.
- **Two-document registration lacks a transaction:** Creating `User` and then `Donor` or `Hospital` can leave a partial record if profile creation fails.
- **Verification state is not normalized:** `verificationStatus`, `verifiedBy`, `verifiedAt`, `verificationNotes`, and document metadata can become inconsistent.
- **Document metadata is not self-validating:** Records can exist with `fileName` but no `storedName`.
- **No referential integrity:** MongoDB does not cascade or block when a referenced `User` is deleted or modified.

#### Recommended Improvements

- Make required donor fields explicit (`bloodGroup`, `dateOfBirth`, `gender`, and `location` when registration completes).
- Use schema validators for date ranges, string lengths, email and mobile formats, blood groups, and exact GeoJSON coordinate pairs.
- Store file size as bytes and MIME type as an allowlist enum.
- Add `unique: true` and normalized formatting for `Hospital.registrationNumber` and `Hospital.officialEmail`.
- Add indexes for `registrationNumber`, `userId` relationship queries, and donor blood group + verification status.
- Encapsulate verification state and document metadata cleanly.
- Enforce role consistency (`donor` for `Donor.userId`, `hospital` for `Hospital.userId`, `admin` for `Hospital.verifiedBy`) via hooks or service checks.
- Avoid a fallback default coordinate; represent missing location as `null` or require it.
- Use MongoDB transactions for donor/hospital registration and rollback.
- Preserve existing documents and indexes without creating duplicate models or removing existing data.

---

### Prompt 5 — Workflow Debugging & Edge-Case Fixes

> Help me debug my existing LifeLink application.
>
> Check the donor registration, login, hospital registration and emergency blood request workflows.
>
> Identify potential frontend, backend and MongoDB errors.
>
> Suggest fixes for the identified issues and help me test the major workflows.
>
> Do not rewrite the application.

#### Response

An end-to-end trace across donor registration, login, hospital registration, and emergency blood requests identified several edge-case and consistency defects, which were fixed cleanly without rewriting the application:

1. **Auth Routes Cleanup & Hospital Registration Hardening (`backend/src/routes/authRoutes.js`)**
   - Removed a duplicated/orphaned rollback `catch` block left on `POST /api/auth/register/admin` while keeping clean `User` + `Donor` rollback and `11000` (`409`) / `ValidationError` (`400`) / `CastError` (`400`) error handling on `POST /api/auth/register/donor`.
   - Strengthened `POST /api/auth/register/hospital` validation to require `confirmPassword`, enforce `8–128` character passwords containing at least one letter and one number, validate official email format, and validate/canonicalize Indian mobile numbers (`+91...`).
   - Required an actual uploaded registration file (`req.file`) on hospital registration (removing the insecure metadata-only fallback), fixed a `createdUser` scoping/reference issue, isolated admin notification failures, and added `User` + `Hospital` rollback on database failure.
   - Added explicit non-empty string type checks on `email` and `password` in `POST /api/auth/login`.

2. **Hospital Registration Frontend Validation (`frontend/src/pages/HospitalRegisterPage.jsx`)**
   - Aligned frontend hospital registration password checks with the backend rule (`8–128` characters with at least one letter and one number).

3. **Emergency Blood Request Validation, Matching & Donation Confirmation (`backend/src/routes/hospitalRoutes.js`)**
   - Validated `bloodGroup`, integer `unitsRequired` (`1–100`), `urgency` (`Critical`, `High`, `Normal`, `Standard`), future `requiredDate`, and `department` length (`<= 100` chars) in `POST /api/hospital/requests`.
   - Enforced `bloodGroup: bloodReq.bloodGroup` during `POST /api/hospital/requests/:requestId/dispatch` so hospitals cannot accidentally dispatch requests to donors of an incompatible blood group.
   - Added `1–100` integer validation and remaining-unit cap checks (`confirmedBefore + unitsDonated <= bloodReq.unitsRequired`) in `POST /api/hospital/responses/:responseId/confirm-donation`.

4. **Verification (`backend/tests/workflow.test.js`, `npm test`, `npm run build`)**
   - Added an assertion verifying over-unit / invalid donation confirmation requests return `400` in `backend/tests/workflow.test.js`.
   - Verified `npm test` in `backend/` (4 workflow tests passed, 0 failures) and `npm run build` in `frontend/` (`vite build` succeeded).
