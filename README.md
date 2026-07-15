# Neighborhood Library App

A full-stack library management system built for the take-home test.

**Stack:** Python · FastAPI · PostgreSQL · SQLAlchemy · Alembic · Next.js 14 · TailwindCSS · Docker

---

## Table of Contents

1. [Requirements Checklist](#requirements-checklist)
2. [Prerequisites](#prerequisites)
3. [Quick Start — Scripts (Recommended)](#quick-start--scripts-recommended)
4. [Quick Start — Docker](#quick-start--docker)
5. [Manual Setup (Step by Step)](#manual-setup-step-by-step)
6. [How to Run Tests](#how-to-run-tests)
7. [How to Test the Service](#how-to-test-the-service)
8. [REST API Reference](#rest-api-reference)
9. [Validation & Error Handling](#validation--error-handling)
10. [Database Schema](#database-schema)
11. [Architecture & Design Decisions](#architecture--design-decisions)
12. [Project Structure](#project-structure)
13. [Git Submission](#git-submission)

---

## Requirements Checklist

Everything from the PDF is implemented:

| Requirement | Done |
|---|---|
| Python backend | ✅ FastAPI |
| PostgreSQL data store | ✅ |
| Track Books (title, author, ISBN, genre, description, copies) | ✅ |
| Track Members (name, email, phone, address, active status) | ✅ |
| Track Borrowing / Returning operations | ✅ |
| Create / Update books and members | ✅ |
| Record when a member borrows a book | ✅ `POST /loans/borrow` |
| Record when a borrowed book is returned | ✅ `PATCH /loans/{id}/return` |
| Query / list borrowed books for a member | ✅ `GET /members/{id}/loans` |
| Overdue book handling | ✅ `GET /loans?overdue_only=true` |
| Input validation on all endpoints | ✅ Pydantic v2 validators |
| Error handling (borrow unavailable book, etc.) | ✅ |
| React / Next.js frontend | ✅ |
| Sample client calls | ✅ `scripts/demo.sh` + curl examples below |
| Docker setup | ✅ `docker-compose up --build` |
| Service layer separating business logic from routes | ✅ `app/services/` |
| Application logging | ✅ `app/logger.py` — structured stdout logging |
| Global error handling | ✅ `@app.exception_handler(Exception)` in `main.py` |
| Backend tests | ✅ 62 passing tests in `backend/tests/` |
| Frontend custom form validation | ✅ Client-side validators with inline field errors |
| Frontend reusable DataTable with pagination | ✅ `components/DataTable.tsx` |
| Frontend reusable FormDialog | ✅ `components/FormDialog.tsx` |
| Frontend Toast notifications (replaces alert) | ✅ `components/Toast.tsx` |
| Frontend ConfirmDialog (replaces confirm) | ✅ `components/ConfirmDialog.tsx` |
| Frontend Error Boundary | ✅ `components/ErrorBoundary.tsx` |
| Centralised API endpoint constants | ✅ `lib/constants.ts` |

---

## Prerequisites

Install these before running anything:

| Tool | Version | Download |
|------|---------|----------|
| Python | 3.11+ | https://www.python.org/downloads/ |
| Node.js | 18+ | https://nodejs.org/en/download/ |
| PostgreSQL | 14+ | https://www.postgresql.org/download/ |
| Git | any | https://git-scm.com/ |

> **Docker is optional** — only needed if you want the one-command Docker setup.

---

## Quick Start — Scripts (Recommended)

Two scripts handle everything. Run them in order.

### Step 1 — Setup (run once, first time only)

| OS | Command |
|----|---------|
| Windows | Double-click `scripts\setup.bat` — or open CMD and run it |
| macOS / Linux | `bash scripts/setup.sh` |

**What setup does, in order:**
1. Checks Python, Node.js, PostgreSQL are installed
2. Creates Python virtual environment (`backend/venv/`)
3. Installs all Python packages from `requirements.txt`
4. Asks you for your PostgreSQL credentials → writes `backend/.env`
5. Starts PostgreSQL service if it is not running
6. Creates the `neighborhood_library` database
7. Runs Alembic migrations (creates all tables)
8. Runs `npm install` for the frontend

### Step 2 — Run (every time)

| OS | Command |
|----|---------|
| Windows | Double-click `scripts\run.bat` — or open CMD and run it |
| macOS / Linux | `bash scripts/run.sh` |

**What run does:**
- Opens a **black terminal window** → Backend (FastAPI on port 8000)
- Opens a **blue terminal window** → Frontend (Next.js on port 3000)
- Opens your browser at `http://localhost:3000` automatically

**To stop:** Close the two terminal windows.

### URLs once running

| | URL |
|-|-----|
| App (Frontend) | http://localhost:3000 |
| **Login page (default landing)** | **http://localhost:3000/login** |
| API | http://localhost:8000 |
| **Interactive API Docs (Swagger)** | **http://localhost:8000/docs** |
| ReDoc | http://localhost:8000/redoc |

### Default login credentials

The frontend requires a login. Use the built-in admin account:

| Field | Value |
|-------|-------|
| Username | `admin` |
| Password | `admin` |

> These credentials are hardcoded in the frontend for demo purposes. All pages (dashboard, books, members, loans) redirect to `/login` automatically if you are not signed in.

---

## Quick Start — Docker

No Python or Node.js installation needed — Docker handles everything.

### Prerequisites
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running

### Run

```bash
git clone <your-repo-url>
cd numino
docker-compose up --build
```

| Service | URL |
|---------|-----|
| Frontend | http://localhost:3000 |
| **Login page (default landing)** | **http://localhost:3000/login** |
| Backend API | http://localhost:8000 |
| Swagger UI | http://localhost:8000/docs |

> Default login: username `admin`, password `admin`.

### Stop

```bash
docker-compose down        # stop
docker-compose down -v     # stop and delete database
```

---

## Manual Setup (Step by Step)

If you prefer to set up everything manually without the scripts.

### 1. Clone the repo

```bash
git clone <your-repo-url>
cd numino
```

### 2. Create the database

Open `psql` or pgAdmin and run:

```sql
CREATE DATABASE neighborhood_library;
```

### 3. Configure environment

```bash
cd backend
cp .env.example .env        # macOS / Linux
copy .env.example .env      # Windows
```

Edit `backend/.env` and set your credentials:

```env
DATABASE_URL=postgresql://YOUR_USERNAME:YOUR_PASSWORD@localhost:5432/neighborhood_library
```

### 4. Backend

```bash
cd backend

# Create virtual environment
python -m venv venv
source venv/bin/activate        # macOS / Linux
venv\Scripts\activate.bat       # Windows

# Install dependencies
pip install -r requirements.txt

# Run database migrations (creates all tables)
alembic upgrade head

# Start backend server
uvicorn app.main:app --reload
```

Backend running at: **http://localhost:8000**  
Swagger docs at: **http://localhost:8000/docs**

### 5. Frontend

Open a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend running at: **http://localhost:3000**

> The app will redirect you to **http://localhost:3000/login** on first load.  
> Sign in with **username: `admin`** and **password: `admin`**.

---

## How to Run Tests

```bash
cd backend

# Activate virtual environment first
source venv/bin/activate        # macOS / Linux
venv\Scripts\activate.bat       # Windows

# Run all 62 tests
python -m pytest tests/ -v
```

Tests use an isolated SQLite database — no PostgreSQL needed to run them.

---

## How to Test the Service

### Option A — Swagger UI (easiest)

Open **http://localhost:8000/docs** in your browser.
Every endpoint is listed with a "Try it out" button — no curl or Postman needed.

### Option B — Demo Script

Runs a full end-to-end workflow automatically:

```bash
# Make sure the backend is running first
bash scripts/demo.sh
```

Demonstrates: create books → register members → borrow → duplicate borrow error → search → return → list active loans.

### Option C — curl

```bash
# Create a book
curl -X POST http://localhost:8000/books \
  -H "Content-Type: application/json" \
  -d '{"title":"The Great Gatsby","author":"F. Scott Fitzgerald","isbn":"9780743273565","total_copies":3}'

# Register a member
curl -X POST http://localhost:8000/members \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice Smith","email":"alice@example.com","phone":"555-0101"}'

# Borrow a book
curl -X POST http://localhost:8000/loans/borrow \
  -H "Content-Type: application/json" \
  -d '{"book_id":1,"member_id":1,"due_date":"2026-09-01T00:00:00Z"}'

# List all books a member currently has out
curl "http://localhost:8000/members/1/loans?active_only=true"

# Return a book
curl -X PATCH http://localhost:8000/loans/1/return

# List overdue loans
curl "http://localhost:8000/loans?overdue_only=true"

# Search books
curl "http://localhost:8000/books?search=gatsby"
```

---

## REST API Reference

### Books

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/books` | List all books — params: `search`, `skip`, `limit` |
| `GET` | `/books/{id}` | Get a single book |
| `POST` | `/books` | Create a book |
| `PUT` | `/books/{id}` | Update a book |
| `DELETE` | `/books/{id}` | Delete a book (blocked if active loans exist) |

### Members

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/members` | List all members — params: `search`, `active_only` |
| `GET` | `/members/{id}` | Get a single member |
| `POST` | `/members` | Register a member |
| `PUT` | `/members/{id}` | Update a member |
| `DELETE` | `/members/{id}` | Delete a member (blocked if active loans exist) |
| `GET` | `/members/{id}/loans` | All loans for a member — param: `active_only=true` |

### Loans

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/loans` | List loans — params: `active_only`, `overdue_only` |
| `GET` | `/loans/{id}` | Get a single loan |
| `POST` | `/loans/borrow` | Borrow a book |
| `PATCH` | `/loans/{id}/return` | Return a book |

---

## Validation & Error Handling

| Rule | HTTP Status |
|------|-------------|
| Book title / author empty or > 255 chars | `422` |
| ISBN not valid 10 or 13-digit format | `422` |
| Member email invalid format | `422` |
| Due date not in the future | `422` |
| Duplicate ISBN | `409 Conflict` |
| Duplicate member email | `409 Conflict` |
| Borrowing a book with no available copies | `409 Conflict` |
| Member already has this book borrowed | `409 Conflict` |
| Inactive member trying to borrow | `403 Forbidden` |
| Returning a book already returned | `409 Conflict` |
| Deleting book / member with active loans | `409 Conflict` |
| Resource not found | `404 Not Found` |

---

## Database Schema

```
┌──────────────────────────────────────────────────────┐
│ books                                                │
│  id              SERIAL PRIMARY KEY                  │
│  title           VARCHAR(255) NOT NULL               │
│  author          VARCHAR(255) NOT NULL               │
│  isbn            VARCHAR(20)  UNIQUE                 │
│  genre           VARCHAR(100)                        │
│  description     TEXT                                │
│  total_copies    INTEGER  CHECK(>= 1)                │
│  available_copies INTEGER CHECK(>= 0, <= total)      │
│  created_at      TIMESTAMPTZ                         │
│  updated_at      TIMESTAMPTZ  (auto-updated trigger) │
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│ members                                              │
│  id         SERIAL PRIMARY KEY                       │
│  name       VARCHAR(255) NOT NULL                    │
│  email      VARCHAR(255) UNIQUE NOT NULL             │
│  phone      VARCHAR(30)                              │
│  address    TEXT                                     │
│  is_active  BOOLEAN DEFAULT TRUE                     │
│  created_at TIMESTAMPTZ                              │
│  updated_at TIMESTAMPTZ  (auto-updated trigger)      │
└──────────────────────────────────────────────────────┘

┌──────────────────────────────────────────────────────┐
│ loans                                                │
│  id          SERIAL PRIMARY KEY                      │
│  book_id     INTEGER  FK → books.id                  │
│  member_id   INTEGER  FK → members.id                │
│  borrowed_at TIMESTAMPTZ NOT NULL (default = now)    │
│  due_date    TIMESTAMPTZ NOT NULL                    │
│  returned_at TIMESTAMPTZ                             │
│  is_returned BOOLEAN DEFAULT FALSE                   │
└──────────────────────────────────────────────────────┘

  books  1 ──< loans >── 1  members
```

---

## Architecture & Design Decisions

**FastAPI** — chosen for automatic Swagger/OpenAPI docs at `/docs`, Pydantic v2 integration for validation, and clean router organisation.

**Service layer (`app/services/`)** — business logic is separated from HTTP route handlers. Routers only parse requests and return responses. All DB queries, business rules, and error raising live in `book_service.py`, `member_service.py`, and `loan_service.py`. This makes the logic independently testable and easy to extend.

**Structured logging (`app/logger.py`)** — a single `configure_logging()` call at startup sets up stdout logging with timestamps and module names. Every service logs `INFO` on successful operations and `WARNING` on rejections (duplicate ISBN, no copies, etc.). The global `@app.exception_handler(Exception)` in `main.py` catches any unhandled error, logs the full traceback server-side, and returns a safe `500 JSON` — no internal details leaked to clients.

**SQLAlchemy + Alembic** — ORM for type-safe DB access. Alembic manages versioned migrations — the schema is reproducible on any machine with `alembic upgrade head`.

**PostgreSQL constraints** — `available_copies` is protected by DB-level `CHECK` constraints so it can never go negative or exceed `total_copies`, even with direct SQL access.

**`available_copies` stored field** — stored and updated atomically on each borrow/return rather than calculated on every read. Fast and consistent.

**`is_active` soft-delete for members** — members with loan history are deactivated, not deleted. Loan history is preserved.

**`updated_at` PostgreSQL trigger** — a `BEFORE UPDATE` trigger keeps `updated_at` accurate even for raw SQL updates, not just ORM operations.

**Frontend component architecture** — reusable components replace all browser-native UI:
- `DataTable` — shared table with server-side pagination across all list views
- `FormDialog` — shared modal wrapper for all Create/Edit forms (Escape key, focus trap, error banner)
- `Toast` — replaces `window.alert()` with success/error/info notifications
- `ConfirmDialog` — replaces `window.confirm()` with a Promise-based modal
- `ErrorBoundary` — catches render errors app-wide with a recoverable UI
- `lib/constants.ts` — all API endpoint paths centralised, no hardcoded strings in components

---

## Project Structure

```
numino/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app, CORS, global error handler, lifespan logging
│   │   ├── config.py        # Settings loaded from .env
│   │   ├── database.py      # SQLAlchemy engine and session
│   │   ├── logger.py        # Centralised logging configuration
│   │   ├── models.py        # ORM models: Book, Member, Loan
│   │   ├── schemas.py       # Pydantic request/response + validators
│   │   ├── routers/         # Thin HTTP handlers — no business logic
│   │   │   ├── books.py
│   │   │   ├── members.py
│   │   │   └── loans.py
│   │   └── services/        # Business logic layer
│   │       ├── book_service.py
│   │       ├── member_service.py
│   │       └── loan_service.py
│   ├── tests/               # 62 pytest tests (SQLite, no Postgres needed)
│   │   ├── conftest.py      # Fixtures: client, sample_book, sample_member, sample_loan
│   │   ├── test_books.py    # 21 tests
│   │   ├── test_members.py  # 22 tests
│   │   └── test_loans.py    # 19 tests
│   ├── alembic/versions/
│   │   └── 001_initial_schema.py   # DB migration with triggers
│   ├── requirements.txt
│   ├── Dockerfile
│   └── .env.example
├── frontend/
│   └── src/
│       ├── app/
│       │   ├── page.tsx           # Dashboard — live stats
│       │   ├── books/page.tsx     # Books CRUD + search + pagination
│       │   ├── members/page.tsx   # Members CRUD + search + pagination
│       │   └── loans/page.tsx     # Borrow, return, filter tabs + pagination
│       ├── components/
│       │   ├── Navbar.tsx         # Active-link navigation
│       │   ├── AuthGuard.tsx      # Route protection
│       │   ├── DataTable.tsx      # Reusable table with pagination
│       │   ├── FormDialog.tsx     # Reusable Create/Edit modal wrapper
│       │   ├── Toast.tsx          # Toast notification system
│       │   ├── ConfirmDialog.tsx  # Async confirm modal (replaces window.confirm)
│       │   └── ErrorBoundary.tsx  # App-level error boundary
│       └── lib/
│           ├── api.ts             # Typed Axios API client
│           ├── auth.tsx           # Auth context + login/logout
│           └── constants.ts       # Centralised API endpoint paths + pagination defaults
├── scripts/
│   ├── setup.bat / setup.sh  # First-time setup (Windows / Mac+Linux)
│   ├── run.bat   / run.sh    # Start both servers (Windows / Mac+Linux)
│   └── demo.sh               # End-to-end API demo
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## Git Submission

### Push to GitHub

```bash
# 1. Create a new empty repo on github.com (no README, no .gitignore)

# 2. Link and push (repo is already committed locally)
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO.git
git branch -M main
git push -u origin main
```

### What is committed vs ignored

| Committed ✅ | Ignored ❌ |
|---|---|
| All source code | `venv/` |
| `requirements.txt`, `package.json` | `node_modules/` |
| `alembic/` migrations | `.next/` build output |
| `.env.example` | `.env` (your secrets) |
| `docker-compose.yml`, Dockerfiles | `__pycache__/` |
| `scripts/` | `_backend.bat`, `_frontend.bat` (temp) |

### Verify no secrets are committed

```bash
git ls-files | grep ".env"
# Should only show:  backend/.env.example
```
