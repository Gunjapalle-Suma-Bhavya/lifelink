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
