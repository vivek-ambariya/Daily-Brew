# AI Notes — Mistakes Caught & Engineering Decisions

## 3+ Places Where the AI Got Something Wrong or Sub-Optimal (and How It Was Fixed)

### 1. SQLite `COLLATE NOCASE` + `OR` Silently Bypassed B-Tree Indexes (`SCAN orders`)
- **What the AI wrote:** In `backend/app.py` (`search_orders`), the query used:
  `WHERE order_id = ? COLLATE NOCASE OR awb = ? COLLATE NOCASE OR customer_phone = ?`
- **How it was caught:** Running `EXPLAIN QUERY PLAN` during the Stage 1 audit revealed `(3, 0, 216, 'SCAN orders')` — a full $O(N)$ table scan because the default `BINARY` indexes didn't match `COLLATE NOCASE`, and SQLite couldn't merge the 3-column `OR`.
- **How it was fixed:** Added explicit `idx_orders_id_nocase`, `idx_orders_awb_nocase`, and composite `idx_orders_phone_created` indexes, and rewrote `search_orders()` as sequential indexed queries—verified via `EXPLAIN QUERY PLAN` to show `SEARCH orders USING INDEX`.

### 2. Unlayered `.roll` CSS Class Overrode Tailwind `hidden` on Mobile Navbar
- **What the AI wrote:** In `frontend/src/index.css`, `.roll { display: inline-block; }` was placed outside `@layer`, while `customer-home.tsx` used `className="roll hidden md:inline-block"` to hide `About` and `Shelf` on phones.
- **How it was caught:** In Tailwind v4, unlayered CSS overrides `@layer utilities`, so `display: inline-block` beat `hidden` (`display: none`), leaving `About` and `Shelf` visible on 375 px mobile screens.
- **How it was fixed:** Wrapped `.roll` inside `@layer components` in `frontend/src/index.css` so responsive `hidden md:inline-block` utility classes take precedence cleanly.

### 3. Client-Trusted Order Totals & Unbounded 10-Thread Concurrency Drops (`Errno 54`)
- **What the AI wrote:** `POST /api/orders` trusted `total` directly from the client payload (allowing `total: -500` or tampered discounts), and `ThreadingHTTPServer` had default `request_queue_size = 5` while `get_conn()` executed `PRAGMA journal_mode=WAL;` on every request.
- **How it was caught:** Code audit of `POST /api/orders` + live 10-parallel-request stress test (`ConnectionResetError: [Errno 54] Connection reset by peer`).
- **How it was fixed:** Moved `PRODUCT_CATALOG`, `BREW15`, `BOGO`, and `COD` calculation strictly to the backend (`compute_authoritative_order`), added `request_queue_size = 64`, and ran `PRAGMA journal_mode=WAL;` once during `init_db()`.

### 4. `baseline.py` Crashed With HTTP 429 on 15-Question Loop
- **What the AI wrote:** Initial `baseline.py` called Groq 15 times back-to-back without `429` retry handling, crashing mid-benchmark on Groq's free-tier TPM window.
- **How it was caught:** First `python3 baseline.py` run threw `urllib.error.HTTPError: HTTP Error 429: Too Many Requests`.
- **How it was fixed:** Added bounded retry-with-backoff respecting `Retry-After` in `baseline.py` while still recording honest end-to-end latency.

### 5. Delayed-Shipment SQL Filter Diverged From Python `_clock_now()` Check
- **What the AI wrote:** `is_shipped_over_7_days()` switched between `REFERENCE_NOW` (`2026-11-28`) for seeded orders and `_clock_now()` for new orders, whereas `list_orders("delayed")` and `get_stats()["delayed_shipments"]` compared SQL `julianday` solely against `REFERENCE_NOW`.
- **How it was caught:** Final independent code audit comparing SQL queries against Python row enrichment logic.
- **How it was fixed:** Extracted a shared `_delayed_sql_clause()` helper (`CASE WHEN created_at <= ? THEN ? ELSE ? END`) reused by both `list_orders` and `get_stats`, verified by `test_login_rate_limit_and_delayed_clock_parity`.

---

## 1 Decision Made Against the AI's Suggestion (and Why)

- **AI's suggestion:** Build Part C / Storefront using plain HTML/CSS/JS and keep the internal support view as a minimal single-page table/CLI (`GlassyDashboard` only).
- **My decision:** I chose **React + TypeScript + Tailwind CSS v4** with a unified **Swiss editorial design system** (`Inter Tight`, `1px` hairline grids, `#ff5b14` accents) pairing a full **Customer Storefront** (interactive physics `CoffeePourMenu`, 3D `CoffeeProductShelf`, `Cart` with `BREW15` + `BOGO`, and live `BrewBuddyChat`) with the protected **Team Ops Console** (`Sales & Orders`, `Support Desk`, `Indexing & Audit`).
- **Why:** Having a real storefront that feeds live orders and chat tickets directly into the SQLite Support Ops Dashboard demonstrates end-to-end product thinking—and can still be cleanly code-split (`React.lazy`) and verified in one local setup.
