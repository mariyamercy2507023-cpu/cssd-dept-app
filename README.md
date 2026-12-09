# CSSD SteriTrack Pro — Central Sterile Supply Department Hospital Portal

Full-stack Hospital CSSD Portal built with **Next.js 14 (React + Tailwind CSS)**, **Node.js + Express**, and **PostgreSQL**.  
Designed for **100% Barcode & QR Code traceability** across Zones I, II, and III with strict Role-Based Access Control (Admin, CSSD Staff, and Restricted Guest), automated lifespan monitoring, surgical set bundling, visual sterile drawers, drag-and-drop staff management, and multi-sheet Excel compliance exports.

---

## Folder Structure

```text
cssd-hospital-portal/
├── database/
│   ├── schema.sql          # PostgreSQL schema (tables, sequences, indexes)
│   └── seed.sql            # Seeded departments, drawers, OTs, compliance audits
├── backend/
│   ├── .env.example        # Backend environment template
│   ├── package.json
│   └── src/
│       ├── app.js          # Express app, Helmet, CORS, route wiring
│       ├── server.js       # Server entrypoint (PORT 5000)
│       ├── config/db.js    # PostgreSQL connection pool
│       ├── db/init.js      # Idempotent DB initializer & demo data seeder
│       ├── middleware/     # JWT auth & strict RBAC middleware
│       ├── utils/          # Fuzzy search, Login/Barcode/Batch generators, Audit logger
│       ├── controllers/    # Auth, Stats, Staff, Instruments, Workflow, Batches, Sets, Drawers, Admin
│       └── routes/         # REST API endpoints
├── frontend/
│   ├── .env.example        # Frontend environment template
│   ├── vercel.json         # Vercel deployment config
│   ├── next.config.mjs
│   └── src/
│       ├── lib/api.js      # Fetch client + Excel blob downloader
│       ├── context/        # AuthContext + LanguageContext (EN, Tamil, Hindi, Spanish)
│       ├── components/     # DashboardShell, TypeOrScanInput, LanguageToggle
│       └── app/
│           ├── page.jsx                # Startup-template Hospital Landing Page + Live KPIs
│           ├── login/page.jsx          # Auto-filled Login ID & Quick Role Sign-In
│           └── dashboard/
│               ├── page.jsx            # Overview KPIs, EOL Watchlist, Activity Feed
│               ├── scanning/page.jsx   # 1. Scanning & Spreadsheet (Before Zone I)
│               ├── zone-1/page.jsx     # 2. Zone I: Intake & Decontamination
│               ├── zone-2/page.jsx     # 3. Zone II: Packing, Batches & 5-Point Checklist
│               ├── zone-3/page.jsx     # 4. Zone III: Visual Drawers & OT Delivery
│               ├── inventory/page.jsx  # 5. Master Inventory, Lifespan & Surgical Sets
│               └── admin/page.jsx      # 6. Admin Panel (Drag-Drop Staff, OT Editor, Activity, Excel)
├── render.yaml             # One-click Render Backend + PostgreSQL blueprint
├── package-project.sh      # Helper script to re-zip clean project archive
└── package.json            # Root convenience scripts
```

---

## Local Development Setup (`localhost:3000` & `localhost:5000`)

### Prerequisites
- **Node.js** 18+ and **npm** 9+
- **PostgreSQL** 14+ running locally

### 1. Create the PostgreSQL Database
```bash
psql -U postgres -c "CREATE DATABASE cssd_portal;"
```

### 2. Configure Environment Variables
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
```
Edit `backend/.env` and update `DATABASE_URL` with your local PostgreSQL username/password (default: `postgresql://postgres:postgres@localhost:5432/cssd_portal`).

### 3. Install Dependencies & Initialize Database
```bash
npm run install:all
npm run db:init
```
`npm run db:init` creates all tables, sequences, hospital departments, Zone III drawers, Operation Theaters, 10 sample instruments, 2 surgical sets, 2 sterilization batches, 6 compliance audits, and default accounts.

### 4. Start Backend (`localhost:5000`) and Frontend (`localhost:3000`)
In Terminal 1:
```bash
npm run dev:backend
```
In Terminal 2:
```bash
npm run dev:frontend
```
Open **`http://localhost:3000`** in your browser.

---

## Seeded Demo Accounts (Auto-Filled on `/login`)

| Role | Auto-Generated Login ID | Password | Permissions |
|---|---|---|---|
| **Admin** | `CSSD-ADM-1001` | `Admin@123` | Full access: Staff drag-and-drop, OT editor, Excel export, Audit logs, Zones I–III |
| **CSSD Staff** | `CSSD-STF-2001` | `Staff@123` | Scanning & Spreadsheet, Zones I–III workflows, Batches, Checklists, Inventory & Sets |
| **Restricted Guest** | `CSSD-GST-3001` | `Guest@123` | Read-only Overview, Master Inventory, and Zone III Drawer display (no mutations/exports) |

---

## Cloud Deployment (Render + Vercel)

### Backend + PostgreSQL on Render
1. Push this repository to GitHub.
2. In Render, click **New + -> Blueprint** and select the repo (`render.yaml` is pre-configured).
3. Render automatically provisions PostgreSQL (`cssd_portal`), builds `backend/`, runs `npm run db:init`, and starts Express on `/api/health`.
4. Copy your live Render URL (e.g., `https://cssd-hospital-backend.onrender.com`).

### Frontend on Vercel
1. In Vercel, import the same GitHub repository and set **Root Directory** to `frontend`.
2. Add Environment Variable:
   - `NEXT_PUBLIC_API_URL` = `https://cssd-hospital-backend.onrender.com/api`
3. Deploy. Then set `CORS_ORIGIN` on Render to your live Vercel URL (`https://your-app.vercel.app`).
