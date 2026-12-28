# NextStep

Letter of Recommendation (LOR) management portal for GSSS Institute of Engineering & Technology for Women, Mysuru.

NextStep digitizes the LOR workflow end to end: students choose one or two faculty members and submit requests with supporting documents, faculty review and edit letters before approving them, approved letters download in one click as PDFs in the official GSSS college template, students can request edits after approval, coordinators monitor department-wide progress and export reports, and administrators manage accounts and system health.

Faculty LOR requests cover Higher Studies Abroad, Higher Studies in India, Research Program, Research Paper and IEEE Program. Placements and internships do not need faculty approval; they are submitted directly to a separate Placement & Internship Cell managed by the department coordinator.

## Live Deployment

| Service | URL |
| --- | --- |
| Frontend | https://nextstep-gamma-nine.vercel.app |
| Backend API | https://nextstep-api-n1bk.onrender.com |
| API health check | https://nextstep-api-n1bk.onrender.com/health |
| Public statistics | https://nextstep-api-n1bk.onrender.com/api/public/stats |

## Features

### Student
- Choose one or two faculty members when submitting an LOR request (selection is mandatory; the second faculty member is optional). Each selected faculty member receives their own request and writes their own letter.
- Submit supporting details and documents including purpose, institution, program, deadline, SOP and resume.
- Track each request with a saved activity timeline, including repeat change requests, decisions and document uploads.
- Download approved letters in one click as PDFs in the official GSSS college-template format, with a filename that identifies the student and faculty member.
- Request changes to an approved letter with a note; the request returns to the faculty member for editing and re-approval, after which a fresh PDF is generated.
- Withdraw pending requests and update placement or higher-studies outcomes after approval.
- After downloading an approved LOR, submit the stamped hard-copy PDF; after admission, upload a college ID card or admission proof PDF. Both notify the faculty member and placement coordinator.
- Change the account password from Profile → Change Password (for dummy passwords issued by coordinators).
- Submit placement and internship offers with an offer letter PDF in the separate Placements & Internships section (no faculty LOR required), track verification status, preview/download the PDF and withdraw pending offers.

### Faculty
- Review assigned requests with status and search filters, pagination and overdue highlights.
- Draft letters from Higher Studies, Job / Internship and General templates.
- Edit the letter body, reset to the selected template, preview, approve or reject with remarks.
- See student change-request notes and edit the existing letter before re-approving.
- View stamped hard-copy and admission-proof documents submitted by students, and upload them on the student's behalf when needed.
- Automatic PDF generation in the official GSSS college template and student notification on approval.

### Coordinator and Admin
- Search and filter all LOR requests with a read-only detail panel.
- Department analytics, branch statistics and recent activity.
- Placement & Internship Cell: all offers in one centered view with clickable total/type/status counts, company-wise breakdowns, student search/filter, PDF preview/download and verify/needs-attention actions.
- CSV report export with request, decision and outcome columns.
- User management, account approval queue and live system health status.
- Department coordinators manage students and faculty batch-wise (e.g. 2024-2028), including one-click bulk student import/update from CSV or pasted Excel rows with a dummy password and downloadable credentials.
- Coordinators can view post-approval LOR documents and upload them on behalf of a student.

### Platform
- Role-based access control using Supabase Auth and JWT validation.
- Faculty signup approval workflow with admin approve or reject actions.
- Account status enforcement for pending, active, read-only and deactivated users.
- Forgot-password and password-reset flow using Supabase Auth.
- In-app notification bell with unread counts and mark-read actions.
- Transactional email templates for request, decision, change-request, withdrawal, reminder and account events.
- Daily reminder job for requests pending longer than three days, once per 48 hours.
- File validation for PDF, DOC and DOCX uploads up to 5 MB with sanitized storage paths.

## Roles and Access

| Role | Capabilities |
| --- | --- |
| Student | Self-register, create requests with 1–2 faculty, view own requests, withdraw pending requests, request edits to approved letters, update outcomes, download PDFs |
| Faculty | Register for admin approval, view assigned requests, draft and edit letters, approve or reject requests, re-approve revised requests |
| Coordinator | View all requests and analytics, manage the Placement & Internship Cell, export reports, view users |
| Admin | Approve or reject faculty accounts, manage user roles and statuses, view system health |

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 18, Vite 5, Tailwind CSS 3, React Router 6, Axios, Supabase JS |
| Backend | Node.js, Express 4, Supabase JS, Multer, Helmet, Express Rate Limit, Winston |
| Documents and email | PDFKit, Resend, node-cron |
| Data and auth | Supabase Auth, PostgreSQL, Supabase Storage |
| Hosting | Vercel (frontend), Render (backend) |

## Architecture

```text
React SPA (Vercel)
        |
        v
Express API (Render)
  |-- Supabase Auth, PostgreSQL, Storage
  |-- PDFKit letter generation
  |-- Resend email delivery
  `-- Scheduled reminders
```

- The frontend attaches the Supabase access token to each API request.
- The backend validates tokens and enforces role and ownership rules before accessing data.
- Privileged database and storage operations use the Supabase service role key on the server only.
- Uploaded documents and generated LOR PDFs are stored in the public Supabase Storage bucket `nextstep-files`.
- Selecting two faculty members creates two independent `lor_requests` rows, one per faculty, so no schema migration is required. Each approved request produces its own letter PDF.
- Placement and internship offers reuse `lor_requests` with the `letter_template='placement_cell'` marker and `purpose` set to `Placement` or `Internship`, so no schema migration is required. They are excluded from all LOR lists, counts, reports, reminders and public statistics; the offer letter PDF is stored in Supabase Storage and streamed through an authenticated API endpoint.
- Generated PDFs use the official GSSS letterhead asset (`backend/src/assets/gsss-letterhead.jpg`) on every page, followed by the title "To Whom It May Concern", a justified Times-Roman letter body, and a faculty signature block with designation, department, college address and contact details.

## Project Structure

```text
NextStep/
├── backend/
│   ├── src/
│   │   ├── index.js
│   │   ├── middleware/        JWT authentication and role checks
│   │   ├── routes/            auth, lor, lorDecision, profile, analytics, reports,
│   │   │                      notifications, admin, public
│   │   ├── services/          email, notifications, PDF, templates, cron
│   │   └── utils/             storage helper and database client
│   ├── src/assets/            official GSSS letterhead used in generated PDFs
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── components/        Layout, LetterEditor
│   │   ├── context/           AuthContext
│   │   ├── pages/             student, faculty, coordinator, admin, landing, login
│   │   └── utils/             api client, Supabase client
│   ├── .env.example
│   ├── vercel.json            SPA route rewrites
│   └── package.json
├── postgres/
│   └── init.sql               Database schema
├── render.yaml                Render Blueprint
└── setup.sh                   Optional local setup script
```

## Getting Started

### Prerequisites
- Node.js 18 or newer and npm
- A Supabase project
- Optional: Resend account for email delivery

### 1. Clone and install

```bash
git clone https://github.com/itsdivyaXhiii11/NextStep.git
cd NextStep

cd backend && npm install
cd ../frontend && npm install
```

Alternatively, run `bash setup.sh` from the repository root to generate environment files and install dependencies interactively.

### 2. Configure environment variables

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Update both files with your Supabase project values and local API URL.

### 3. Set up the database and storage

1. Open the Supabase SQL Editor and run `postgres/init.sql` for a new database.
2. Run `postgres/migrations/001_lor_activity.sql` in the SQL Editor. For an existing database, run only this migration. Apply it before deploying the timeline API. It is safe to rerun. Older requests show only events with known timestamps.
3. In Supabase Storage, create a public bucket named `nextstep-files`.

### 4. Create the first admin user

1. Create a user in Supabase Authentication > Users.
2. Run the following in the SQL Editor using the new user's UUID:

```sql
INSERT INTO users (id, name, email, role, status)
VALUES ('<auth-user-uuid>', 'Admin', 'admin@gsss.edu', 'admin', 'active');
```

### 5. Run locally

```bash
# Terminal 1
cd backend && npm run dev

# Terminal 2
cd frontend && npm run dev
```

Open http://localhost:5173.

## Environment Variables

### Backend

| Variable | Required | Description |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-side Supabase key; never expose in the frontend |
| `SUPABASE_ANON_KEY` | Render template | Supplied to the Render Blueprint; server requests use the service role key |
| `FRONTEND_URL` | Production | Allowed CORS origin, for example the Vercel production URL |
| `RESEND_API_KEY` | Optional | Resend API key; use `skip_for_now` or omit to log emails instead of sending |
| `RESEND_FROM` | Optional | Sender identity for outgoing email |
| `COLLEGE_ADDRESS` | Optional | College address printed in the PDF signature block; defaults to KRS Road, Metagalli, Mysuru, Karnataka 570016 |
| `PORT` | Optional | API port; defaults to 5000 and is provided automatically on Render |
| `NODE_ENV` | Optional | Set to `production` on Render |

### Frontend

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase anon public key |
| `VITE_API_URL` | Yes | API base URL including `/api`, for example `http://localhost:5000/api` |

## API Overview

| Area | Endpoints |
| --- | --- |
| Authentication | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/refresh`, `POST /api/auth/forgot-password` |
| Public | `GET /api/public/stats`, `GET /api/public/health`, `GET /health` |
| LOR requests | `POST /api/lor` (accepts `faculty_id` and optional `faculty_id_2`), `GET /api/lor`, `GET /api/lor/:id`, `GET /api/lor/:id/activity`, `GET /api/lor/:id/download`, `GET /api/lor/:id/pdf` (one-click attachment download) |
| Student actions | `PATCH /api/lor/:id/withdraw`, `PATCH /api/lor/:id/request-changes`, `PATCH /api/lor/:id/outcome` |
| Faculty actions | `GET /api/lor/:id/draft`, `PATCH /api/lor/:id/decision` |
| Placement & Internship Cell | `POST /api/placement` (offer letter PDF), `GET /api/placement/mine`, `GET /api/placement`, `PATCH /api/placement/:id/withdraw`, `PATCH /api/placement/:id/review`, `GET /api/placement/:id/offer-letter` |
| Profile | `GET /api/profile`, `PATCH /api/profile`, `GET /api/profile/faculty` |
| Notifications | `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all` |
| Analytics and reports | `GET /api/analytics/dashboard`, `GET /api/analytics/requests`, `GET /api/reports/export` |
| Administration | `GET /api/admin/users`, `PATCH /api/admin/users/:id/status`, `PATCH /api/admin/users/:id/role`, `PATCH /api/admin/users/:id/approve`, `PATCH /api/admin/users/:id/reject`, `GET /api/admin/stats` |

## Deployment

### Backend on Render

The repository includes `render.yaml` configured for a free Render Web Service with root directory `backend`, build command `npm install`, start command `node src/index.js` and health check `/health`.

1. Connect the GitHub repository to Render.
2. Create a Blueprint from `render.yaml`.
3. Provide the required environment variables from the backend table.

A push to `main` triggers automatic backend deployment.

### Frontend on Vercel

1. Import the repository in Vercel with root directory `frontend`.
2. Framework preset: Vite. Build command: `npm run build`. Output directory: `dist`.
3. Add `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` and `VITE_API_URL`.
4. `frontend/vercel.json` handles SPA rewrites for client-side routes.

Manual deployment from the CLI:

```bash
cd frontend
vercel --prod
```

### Production notes

- Add the production site URL and `<frontend-url>/reset-password` to Supabase Authentication > URL Configuration so password reset links redirect correctly.
- Emails are skipped and logged when `RESEND_API_KEY` is `skip_for_now` or unset. Configure a verified Resend key and sender to enable delivery.
- The Render free instance sleeps after inactivity. The first request may be slow, and scheduled reminders require the service to be awake.
- Apply `postgres/init.sql` to every new Supabase project before starting the API.

## Verification

```bash
# Backend syntax check
find backend/src -name '*.js' -print0 | xargs -0 -n1 node --check

# Frontend production build
cd frontend && npm run build

# Live API health
curl https://nextstep-api-n1bk.onrender.com/health
```

## Maintainer

GSSS Institute of Engineering & Technology for Women, Mysuru
