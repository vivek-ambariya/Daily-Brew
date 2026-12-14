# AGENTS.md — AI Coding Instructions for Daily Brew

## Project Overview
- **Part B (Mandatory):** `Brew Buddy` AI customer assistant cost & quality optimization (`baseline.py` vs. `optimized.py`) using `/kb` (17 entries) and `/eval` (15 questions).
- **Part C (Chosen Track):** `"Where is my order?"` internal support dashboard + Daily Brew customer storefront (`backend/app.py` Python + SQLite WAL backend, `frontend/` React + TypeScript + Tailwind v4).

## How to Run
- Part B: `python3 baseline.py` and `python3 optimized.py`
- Backend: `python3 backend/app.py` (port `8001`)
- Frontend: `cd frontend && npm run dev` (port `5173`)
- Tests: `python3 -m unittest discover -s tests -v`

## Strict Rules
1. **Never commit API keys or secrets.** Read `GROQ_API_KEY`, `OPS_ADMIN_PIN`, `ALLOWED_ORIGIN`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET` from `.env` (gitignored). Keep `.env.example` up to date.
2. **Preserve starter code & data:** Keep `baseline.py` intact and compare `optimized.py` honestly. Keep starter CSV rows (`DB10231`–`DB10234`, `T501`–`T502`) intact.
3. **Server-side authority:** Never trust client-calculated totals, coupons, online payment status without Razorpay `HMAC-SHA256` verification, or admin access without `X-Admin-Token` verification.
4. **SQLite index discipline:** Keep `COLLATE NOCASE` & composite indexes active; verify lookups with `EXPLAIN QUERY PLAN`.
5. **Log AI mistakes:** Record concrete bugs and design decisions in `AI_NOTES.md`.
