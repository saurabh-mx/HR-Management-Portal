# SASP HR Management Portal

> **A centralized, role-based Human Resources and Operational Management platform engineered for law enforcement personnel, command staff, and departmental administration.**

---

## 📌 Problem Statement

Managing a high-standard, multi-tiered law enforcement department or serious roleplay organization involves coordinating hundreds of active personnel, hierarchical ranks, duty rosters, disciplinary measures, and specialized divisions. In most organizations, these operations are hindered by several critical problems:

* **Fragmented and Fragile Records**: Critical personnel data is commonly scattered across disparate spreadsheets, Discord channels, and standalone form submissions. This leads to desynchronized rosters, missing records, human error, and a total lack of verifiable audit trails.
* **Heavy Administrative Overhead**: High Command and HR coordinators spend disproportionate amounts of time manually checking leave of absence (LOA) validity, tracking disciplinary strike expirations, tallying duty statuses, and processing promotional transfers.
* **Inadequate Security & Role Isolation**: Conventional spreadsheets cannot enforce granular, row-level access control. Sensitive disciplinary actions, internal affairs investigations, command notes, and personnel evaluations are vulnerable to accidental leaks or unauthorized edits.
* **Disconnected Field & Administrative Experience**: Troopers on duty often lack a single source of truth to check their current standing, review active Standard Operating Procedures (SOP), search penal codes, submit leave requests, verify their digital credentials (ID cards), or apply for sub-department divisions (SOI).

### 💡 The Solution

The **SASP HR Management Portal** bridges the gap between field operations and administrative oversight. Powered by modern web technologies and a secure relational backend, the portal provides:
- A unified single pane of glass for personnel, HR managers, and High Command.
- Strict Role-Based Access Control (RBAC) and database-level security.
- Automated workflows for Leave of Absence, Disciplinary Strikes, and Division Applications.
- Real-time directory search, edge-synchronized documentation, and tamper-resistant digital officer credentials.

---

## ⚡ Core Features

| Feature | Description |
| :--- | :--- |
| **Role-Based Access Control (RBAC)** | Granular permission tiers restricting administrative tools, strike issuance, and roster alterations to authorized Command/HR staff. |
| **Personnel Directory & Digital ID** | Real-time searchable directory with exportable, QR-code-verified digital ID cards (`Flashcards`) for every active trooper. |
| **Disciplinary & Strike Tracker** | Centralized strike management system with severity tiers, automatic expiration tracking, and historical audit logs. |
| **Leave of Absence (LOA) Engine** | Streamlined submission, approval, and real-time monitoring of temporary leaves with automatic roster status updates. |
| **Statement of Interest (SOI)** | Digital recruitment pipeline for specialized sub-departments (e.g., CID, Tactical Units, Air Support, Motors). |
| **Docs, SOP & Penal Code Hub** | Fast in-portal reference for departmental Standard Operating Procedures and State Penal Codes backed by Supabase Edge Functions. |
| **Bodycam & Incident Logs** | Dedicated repository for evidence, bodycam records, and incident reviews. |

---

## 🛠️ Tech Stack

* **Frontend**: React 19, TypeScript, Vite
* **Styling & UI**: Tailwind CSS, Radix UI primitives, Lucide React, Sonner (Toasts)
* **State & Data Fetching**: TanStack React Query v5
* **Backend as a Service**: Supabase (PostgreSQL, Auth, Row-Level Security, Edge Functions, Storage)
* **Tooling & Build**: ESLint 9, PostCSS, Vite HMR

---

## 🚀 Quick Setup

Follow the steps below to get the project running locally in development mode.

### Prerequisites

Ensure you have the following installed on your machine:
- [Node.js](https://nodejs.org/) (version `18.x` or higher; `20.x+` recommended)
- [npm](https://www.npmjs.com/) (version `9.x` or higher) or [pnpm](https://pnpm.io/)
- A free [Supabase](https://supabase.com/) project (with Auth and Database configured)

---

### Step 1: Clone the Repository & Install Dependencies

```bash
# Clone the repository
git clone https://github.com/your-org/hr-portal.git

# Enter the project directory
cd hr-portal

# Install dependencies
npm install
```

---

### Step 2: Configure Environment Variables

Create your local environment file by copying the provided example:

```bash
# Windows (PowerShell)
Copy-Item .env.example .env.local

# macOS / Linux / Git Bash
cp .env.example .env.local
```

Open [`.env.local`](file:///.env.local) and fill in your Supabase credentials:

```env
# Supabase Backend Configuration
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key

# Application & Auth Redirects
VITE_SUPABASE_REDIRECT_URL=http://localhost:5173
VITE_SITE_URL=http://localhost:5173

# Optional: Discord webhook for real-time channel notifications
VITE_DISCORD_WEBHOOK_URL=
```

> [!IMPORTANT]
> - Obtain your `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase Dashboard under **Project Settings > API**.
> - Ensure your Supabase project is active (free tier projects pause automatically after 7 days of inactivity).

---

### Step 3: Run the Development Server

Start the local Vite development server:

```bash
npm run dev
```

The application will be accessible at:
```text
http://localhost:5173
```

---

### Step 4: Verification & Production Build

To verify code quality and build the production-ready distribution:

```bash
# Run ESLint checks
npm run lint

# Compile TypeScript and generate production bundle
npm run build

# Preview production build locally
npm run preview
```

---

## 📂 Architecture Overview

The codebase is organized using a **Feature-Sliced Architecture** under [`src/`](file:///c:/me/Projects/HR-Management-Portal/hr-portal/src):

```text
src/
├── app/               # Entrypoint & root application mounting
├── auth/              # Authentication flows, login modals & RBAC checks
├── components/        # Shared presentation components (ui/, layouts/, common/)
├── constants/         # Global definitions, static landing copy & navigation
├── features/          # Encapsulated domain feature modules:
│   ├── AdminPanel/    # High Command controls, roster management & audit
│   ├── Bodycam/       # Bodycam video logs & documentation
│   ├── Directory/     # Personnel roster and search
│   ├── Identity/      # Digital ID card generation & QR view
│   ├── LOAManagement/ # Leave of Absence review & status tracking
│   ├── SOIManagement/ # Sub-department Statement of Interest workflows
│   └── StrikeManagement/ # Disciplinary strikes & sanctions
├── hooks/             # Custom reusable React hooks
├── lib/               # Supabase client instance, query clients & utilities
├── providers/         # Context providers (Auth, Theme, QueryClient)
├── routes/            # Route declarations & route guards
└── types/             # Global TypeScript interface definitions
```

---

## 📄 License

This project is maintained for internal departmental and community operations. Check with administrative command before redistributing or publishing proprietary assets and configurations.
