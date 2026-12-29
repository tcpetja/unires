# UniRes — South African Student Accommodation Platform

UniRes connects South African university students (NSFAS, Private, and Bursary funded) with verified off-campus student residences across **TUT, UP, Wits, UJ, UL, UCT, and UKZN**.

## Monorepo Structure

- `frontend/` — Next.js 15 (App Router), TypeScript, Tailwind CSS v4, Lucide Icons, Zod, React Hook Form, `@supabase/ssr`
- `backend/` — Python 3.12, FastAPI, Pydantic v2, Supabase Python SDK, PyJWT (`HS256` + `JWKS` verification), Uvicorn
- `supabase/` — Idempotent PostgreSQL schema (`migrations/001_init.sql`) with Row Level Security (RLS), atomic `accept_residence_offer` RPC, storage bucket policies, and South African university seed data (`seed.sql`)

## Local Development

### Backend
```bash
cd backend
cp .env.example .env
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/uvicorn app.main:app --reload --port 8000
```

### Frontend
```bash
cd frontend
cp .env.example .env.local
npm install
npm run dev
```

## Security Highlights
- Strict RBAC enforced in both **FastAPI route dependencies** and **Supabase RLS policies**.
- Private `student-docs` bucket never exposes public URLs; short-lived signed upload and preview URLs are minted via FastAPI after role & ownership verification.
- Atomic Postgres RPC `accept_residence_offer(p_application_id, p_student_id)` prevents bed double-booking via row-level `FOR UPDATE` locking.
