# Daily Brew — AI Assistant Optimization & Support Operations

A full-stack submission for the **Daily Brew** Tech Intern Take-Home Assignment covering **Part B (Mandatory: Brew Buddy Cost & Quality Optimization)** and **Part C ("Where is my order?" Support Dashboard + Customer Storefront)** using **Python 3.13**, **SQLite (WAL mode)**, **Groq API**, **Razorpay Test-Mode Checkout**, and **React + TypeScript + Tailwind CSS v4**.

---

## Run in Under 5 Minutes

### 1. Environment Setup
```bash
cp .env.example .env
# Add GROQ_API_KEY in .env
# Optional: add RAZORPAY_KEY_ID & RAZORPAY_KEY_SECRET for live Test-Mode Razorpay Checkout
# OPS_ADMIN_PIN defaults to dailybrew2026; ALLOWED_ORIGIN defaults to http://localhost:5173
```

### 2. Run Part B (Brew Buddy Baseline vs. Optimized)
```bash
python3 baseline.py     # Writes results_baseline.json
python3 optimized.py    # Writes results_optimized.json (cold run, use_cache=False)
```

### 3. Run Part C (Customer Storefront + Support Ops Console)
Open two terminals:
```bash
# Terminal 1 — Python + SQLite backend (port 8001, auto-seeds data/orders.csv & tickets.csv)
python3 backend/app.py

# Terminal 2 — React + Vite frontend (port 5173)
cd frontend && npm install && npm run dev
```

Open **http://localhost:5173/**:
- **Customer Storefront:** Story & stats since 2000, interactive physics `CoffeePourMenu`, 3D rotatable `CoffeeProductShelf` (Cold Brew, Chikmagalur Coffee Beans pouches, Freeze-Dried Instant jars), `Cart & Checkout` (`BREW15` 15% off > ₹499, automatic `BOGO` > ₹1,099, **Razorpay Online Checkout** with server HMAC-SHA256 verification + **Cash on Delivery +₹40**), and live `Brew Buddy` manual chat (English/Hinglish) + support ticket raising.
- **Team Ops Console:** Click **Team Ops** → enter Operations PIN (`dailybrew2026`) → inspect **Sales & Orders** (`Net Sales`, `Est. Net Profit`, 14-day revenue bar chart, paginated order pipeline), **Support Desk** (lookup by phone / order ID / AWB, editable status-based suggested replies, `>7d` delay & repeat-ticket flags), and **Indexing & Audit** (`audit_logs`).

### 4. Run Automated Security & Integration Tests
```bash
python3 -m unittest discover -s tests -v   # 11 automated tests
cd frontend && npx tsc --noEmit && npm run build
```

---

## Project Structure

```text
├── AGENTS.md                   # AI coding instructions & strict workspace rules
├── AI_NOTES.md                 # Mistakes caught in AI output + human engineering decisions
├── README.md                   # Setup, benchmark measurements, scaling & roadmap
├── ai-logs/session_log.md      # Session timeline & audit log summary
├── baseline.py                 # Part B naive baseline (full 17-entry KB, openai/gpt-oss-120b)
├── optimized.py                # Part B optimized (skip_llm + BM25 top-3 + qwen/qwen3.8-27b + cache)
├── kb/kb-001.txt .. kb-017.txt # 5 starter entries + 12 domain entries
├── eval/
│   ├── questions.txt           # 15 test questions (medical, off-topic, angry, Hinglish, OOS)
│   └── expected.md             # Ground-truth answer criteria
├── data/
│   ├── generate_data.py        # Synthetic generator (preserves starter DB10231-34 & T501-502)
│   ├── orders.csv              # 1,000 orders
│   └── tickets.csv             # 6 starter/sample support tickets
├── backend/app.py              # Zero-dependency stdlib HTTP + SQLite WAL API server
├── frontend/                   # React 19 + TypeScript + Tailwind CSS v4 + Motion UI
└── tests/test_app.py           # 11 unit & API security/pricing/index/Razorpay tests
```

---

## Part B: Brew Buddy Results & Cost Comparison

**Optimizations Implemented in [optimized.py](optimized.py):**
1. **Skip-LLM (`skip_llm`):** Regex classifier detects pure order-status queries (English & Hinglish, excluding damaged/refund cases) and returns the support handoff template at **0 tokens**.
2. **BM25 Top-3 Retrieval + Hinglish Synonyms:** Sends only the top 3 relevant `/kb` entries instead of all 17 entries.
3. **Model Routing:** Routes remaining queries from `openai/gpt-oss-120b` to `qwen/qwen3.8-27b` for lower cost and lower latency.
4. **Atomic Thread-Safe Cache (`cache.json`):** Used in live `/api/chat` (`use_cache=False` during `optimized.py` cold benchmark for honest measurement).

### Measured Benchmark (15 Questions in `eval/questions.txt`)

| Version | Avg input tokens | Avg output tokens | Est. cost per 1,000 questions (₹) | Avg latency (s) | Good answers (out of 15) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Baseline** (`openai/gpt-oss-120b`, full 17-entry KB) | `1016.4` | `177.7` | **₹22.02** | `7.40s` | **15 / 15** |
| **Mine** (`skip_llm` + BM25 top-3 + `qwen/qwen3.8-27b`) | **`220.9`** (-78.3%) | **`36.3`** (-79.6%) | **₹1.90** (-91.4%) | **`0.33s`** (22.4× faster) | **15 / 15** |

### Cost Formula (`₹85 / USD`)
$$\text{Cost per 1,000 queries (₹)} = \left(\frac{\text{Avg Input Tokens}}{1,000} \times P_{\text{in}} + \frac{\text{Avg Output Tokens}}{1,000} \times P_{\text{out}}\right) \times 85$$
- **Baseline (`openai/gpt-oss-120b` @ `$0.15 / 1M` in, `$0.60 / 1M` out):**
  `(1.0164 × 0.15 + 0.1777 × 0.60) × 85 = ₹22.02 / 1,000 questions`
- **Mine (`qwen/qwen3.8-27b` / 20B-class @ `$0.075 / 1M` in, `$0.16 / 1M` out; 2/15 `skip_llm` reflected in averages):**
  `(0.2209 × 0.075 + 0.0363 × 0.16) × 85 = ₹1.90 / 1,000 questions`

*(All 15 answers verified against [eval/expected.md](eval/expected.md): 15/15 good on both versions.)*

### Bonus: Multi-Country Expansion (Dubai Launch)
Instead of duplicating prompts or `/kb`, parameterize market rules in a single `markets.json` config (`IN`, `AE`) keyed by `market_code`: currency (`INR`/`AED`), delivery SLA (`3–7 days` vs. `1–2 days`), local promo rules, and layered KB retrieval (`kb/common/*` + `kb/{market}/*`), passing an optional `Accept-Language` (`en`/`ar`) preference into `SYSTEM_PROMPT`.

---

## Part C: Scaling to 1 Lakh (100,000) Orders & Security Architecture

### Would search still be fast at 1,00,000 orders?
**Yes — sub-millisecond (`O(log N)`).**
- **SQLite B-Tree Indexes in [backend/app.py](backend/app.py):**
  - `idx_orders_id_nocase ON orders(order_id COLLATE NOCASE)`
  - `idx_orders_awb_nocase ON orders(awb COLLATE NOCASE)`
  - `idx_orders_phone_created ON orders(customer_phone, created_at DESC)` (composite index avoids temp B-tree sorting)
- **Verified with `EXPLAIN QUERY PLAN`:** `/api/search` splits lookups into separate indexed queries (`order_id`, `awb`, `customer_phone`), returning `SEARCH orders USING INDEX ...` with zero `SCAN orders`.

### Security & Reliability Controls
- **Authoritative Server Checkout:** Totals, `BREW15` (`> ₹499`), `BOGO` (`> ₹1,099`), and `COD (+₹40)` are computed server-side from `PRODUCT_CATALOG`.
- **Razorpay Payment Verification:** When Razorpay keys are set, `/api/payment/razorpay/order` creates the Razorpay order and `/api/payment/razorpay/verify` checks `HMAC-SHA256` + single-use session expiry before writing the order; unverified `payment_method: "online"` bypasses on `/api/orders` are rejected (`400`).
- **Admin Authentication & Rate Limiting:** All Ops endpoints require `X-Admin-Token` issued by `POST /api/admin/login`; both `/api/admin/login` (`10/min`) and `/api/chat` (`20/min`) enforce sliding-window rate limits (`429`).

---

## What We Would Do Next With Another Week
1. **Razorpay Live Production Keys & Webhooks:** Switch test-mode checkout (`/api/payment/razorpay/order` + `/verify`) to live merchant keys, add Razorpay webhook handling, and move `PRODUCT_CATALOG` to SQLite.
2. **PostgreSQL + Automated CI:** Migrate SQLite storage to PostgreSQL (`psycopg`), run automated Playwright `375px` + API tests in GitHub Actions, and add LLM-as-judge regression scoring for Part B.
3. **Full-Text Search (`FTS5`):** Replace `LIKE '%q%'` in `list_orders` table filtering with a SQLite `FTS5` virtual table for instant partial-text filtering at 100k+ rows.

---

## License & Copyright

© 2026 **Vivek Ambariya** — All Rights Reserved.

This repository was built and published solely for technical internship evaluation. No open-source license is granted; unauthorized copying, redistribution, modification, or resubmission is prohibited without explicit written permission from the author.
