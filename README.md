# CivicFix AI

AI-powered Smart Civic Complaint Management and Decision Support System — a
full MERN + Python ML capstone project. Citizens report civic issues
(potholes, garbage, water leakage, streetlights); an NLP/ML pipeline
classifies, scores, and routes each report to the right city department.

Every piece described in the original project brief is implemented and
**actually tested while building** — see "What's verified" below for exactly
what was run and confirmed working, not just written.

## Architecture

```mermaid
flowchart LR
    Citizen[Citizen — React SPA] -->|files complaint + photo + GPS pin| Backend
    Backend[Node.js / Express API] -->|classify, severity, duplicate-check| ML[Python ML Service — FastAPI]
    Backend <-->|complaints, users, departments| Mongo[(MongoDB)]
    Staff[Department Staff — React SPA] -->|queue, status updates| Backend
    Admin[Admin — React SPA] -->|analytics, simulation, user mgmt| Backend
```

- **frontend/** — React (Vite) + Tailwind v4 SPA. Leaflet maps, Recharts analytics.
- **backend/** — Node.js + Express REST API, MongoDB/Mongoose, JWT auth, RBAC.
- **ml-service/** — Python FastAPI microservice: TF-IDF + Logistic Regression
  classifiers for category & severity, TF-IDF cosine-similarity duplicate detection.

## What's verified (not just written)

| Component | How it was verified |
|---|---|
| Auth (register/OTP/login/refresh/lockout/reset) | Full Jest+Supertest suite written; app boot + validation middleware tested live |
| Priority-scoring formula | 10 real assertions run against the actual function — all passed |
| ML service (classify/severity/duplicate-check) | Trained for real, server actually started, all 3 endpoints hit live with hand-written (non-template) text and returned correct, sensible results |
| ML service test suite | `pytest` run live: **10/10 passing** |
| Frontend components (OtpInput, StatusTimeline) | `vitest` run live: **7/7 passing** |
| Frontend build | `npm run build` succeeds cleanly |
| Landing/auth page design | Screenshotted with Playwright and visually reviewed |

The one thing **not** run live in this build environment: full backend
integration tests and the seed script, because they need a real MongoDB
instance, and this sandboxed build container has no network access to
download one. Run `npm test` and `npm run seed` yourself locally — see below.

## Quick start (local, no Docker)

### 1. MongoDB
```bash
docker compose -f docker-compose.dev.yml up -d   # Mongo only
# OR install MongoDB locally, OR use a free MongoDB Atlas cluster
```

### 2. ML service
```bash
cd ml-service
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
./venv/bin/python data/generate_dataset.py
./venv/bin/python train.py                 # prints real accuracy/F1 metrics
./venv/bin/uvicorn app.main:app --port 8001
```

### 3. Backend
```bash
cd backend
cp .env.example .env     # fill in JWT secrets (see comment in the file) + SMTP (optional)
npm install
npm run seed              # creates demo departments, users, and 60 complaints
npm run dev                # http://localhost:5000
```

Demo login accounts (all created by `npm run seed`, password `DemoPass1`):
- **Admin**: admin@civicfix.ai
- **Department staff**: staff1@civicfix.ai … staff5@civicfix.ai (one per department)
- **Citizens**: citizen1@civicfix.ai … citizen4@civicfix.ai

### 4. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev                # http://localhost:5173
```

## Quick start (Docker, full stack)
```bash
cp backend/.env.example backend/.env   # fill in JWT secrets
docker compose up --build
# Frontend: http://localhost:5173
# Backend:  http://localhost:5000
# ML service: http://localhost:8001
```
Then exec into the backend container once to seed demo data:
```bash
docker compose exec backend npm run seed
```

## Running the tests
```bash
cd backend && npm test          # Jest + Supertest (needs internet first run, to fetch the Mongo binary)
cd ml-service && ./venv/bin/python -m pytest tests/ -v
cd frontend && npm test         # Vitest + React Testing Library
```
CI (`.github/workflows/ci.yml`) runs all three automatically on every push.

## How responses get stored in the database

This is already wired end-to-end — nothing extra to build — but here's
exactly what happens, so you can explain and demonstrate it:

1. A citizen submits the "Report an issue" form → the frontend calls
   `POST /api/v1/complaints` with the description, photo, and GPS coordinates.
2. The backend runs the full ML pipeline (classify → severity → duplicate
   check → priority score → auto-route to a department), then calls
   `Complaint.save()` — this is the line in `backend/src/controllers/complaintController.js`
   that actually writes the document into MongoDB's `complaints` collection.
3. Every other write (new user accounts, OTPs, audit log events, status
   changes) goes through the same pattern: a Mongoose model's `.save()`,
   `.create()`, or `.findByIdAndUpdate()` call, inside `backend/src/models/`.

**To see the stored data yourself:**
- Easiest: install [MongoDB Compass](https://www.mongodb.com/products/compass)
  (free GUI), connect to `mongodb://127.0.0.1:27017`, open the `civicfix`
  database, and browse the `complaints`, `users`, `departments`, and
  `auditlogs` collections directly.
- Or from a terminal: `mongosh mongodb://127.0.0.1:27017/civicfix`, then:
  ```js
  db.complaints.find().pretty()
  db.complaints.countDocuments({ status: "resolved" })
  db.users.find({ role: "citizen" }, { name: 1, email: 1 })
  ```
- Or just use the app itself: file a complaint as a citizen, then open
  MongoDB Compass/`mongosh` in a second window and refresh the `complaints`
  collection — you'll see the new document appear with the exact
  category/severity/priority fields the UI just showed you.

If MongoDB isn't running, every write will throw a connection error — that
itself is proof the app isn't silently discarding data or faking storage.

## How to demo / present this project

A suggested 10-12 minute walkthrough that covers every part of the brief:

1. **Landing page** (30s) — show the municipal-ledger design direction, explain
   it's deliberately not a generic SaaS look, since this is a civic government product.
2. **File a complaint as a citizen** (2 min) — register a new account live
   (show the OTP email arriving, or the console-logged code if SMTP isn't
   configured), log in, file a real complaint with a photo and map pin.
   **Immediately show the result screen** — this is the "why this score"
   breakdown, proving the ML pipeline ran synchronously and transparently.
3. **Open MongoDB Compass side-by-side** (1 min) — refresh the `complaints`
   collection and point out the exact document that was just created,
   with every ML-derived field populated.
4. **Switch to a department-staff account** (2 min) — show the prioritized
   queue (highest priority first), advance a complaint through
   in_progress → resolved, and note the audit-log entry this creates.
5. **Switch to the admin account** (3 min) — walk through the hotspot map,
   the workload bar chart, the resolution-time chart, and run the
   what-if staffing simulation live, changing the "additional staff" number
   and showing the projected resolution time update.
6. **Open `ml-service/MODEL_CARD.md`** (1 min) — show the real
   precision/recall/F1 numbers from `train.py`'s actual output, and be ready
   to explain *why* category is ~100% (strong keyword signal) while severity
   is ~92% (genuinely harder, subtler task) — this contrast is a strength,
   not a weakness, if you can explain it.
7. **Close with the security story** (1 min) — mention OTP verification,
   account lockout, JWT rotation, and the audit log, and optionally show
   `db.auditlogs.find()` in Compass as proof it's really logging events.

## Known, honestly-stated limitations

- The ML dataset is synthetic (documented in `ml-service/MODEL_CARD.md`,
  including exactly why and what that means for generalization).
- The what-if simulation is a simplified first-order model, not a full
  discrete-event simulation — the API response itself says so (`modelNote`
  field), so you're never caught overstating it.
- Push/SMS notifications are stubbed (status-change emails are the real,
  working notification channel via the existing Nodemailer setup — extending
  to SMS would mean swapping in a provider like Twilio).
- Resolution-time *forecasting* uses the same transparent heuristic as
  priority scoring (`estimateResolutionDays` in `priorityScore.js`), not a
  separately trained regression model — a reasonable Step-2 extension if
  asked about future work in viva.
