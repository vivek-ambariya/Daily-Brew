# AI Session Logs — Daily Brew

Raw workflow summary of prompts, tool verification, bugs caught, and iterations during development.

## Session Timeline

1. **Assignment Breakdown & Pre-Coding Rules:**
   - Parsed all 7 pages of the Take-Home Assignment PDF and created `AGENTS.md` + initial pre-coding checklist (`README.md`).
2. **API Key & Model Selection (Part B):**
   - Live-tested both Groq and Gemini keys; noticed `llama-3.1-8b-instant` was unavailable (`404`) on the Groq key while `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, and `qwen/qwen3.8-27b` succeeded.
   - Benchmarked all 3 Groq models on Hinglish prompts (`"cold brew kholne ke baad kitne din chalega?"`, pregnancy safety, order delay). Chose `openai/gpt-oss-120b` as Baseline and `qwen/qwen3.8-27b` + BM25 top-3 retrieval + `skip_llm` for `optimized.py`.
   - Caught HTTP 429 rate-limit crash on `baseline.py` and added bounded `Retry-After` backoff.
   - Measured honest results across 15 questions: Baseline `1016.4` in / `177.7` out / `7.40s` vs. Optimized `220.9` in / `36.3` out / `0.33s` (`15/15` good answers).
3. **Part C Backend & Storefront Build:**
   - Generated `1,000` rows in `data/orders.csv` (`DB10231`–`DB11230`) and `6` rows in `data/tickets.csv` (`T501`–`T506`).
   - Built Python `sqlite3` + `http.server` API (`backend/app.py`) and React + TypeScript + Tailwind frontend (`CustomerHome`, `CoffeePourMenu`, `CoffeeProductShelf` with cups/bean pouches/instant jars, `BrewBuddyChat`, and `GlassyDashboard`).
   - Applied Swiss/industrial editorial design tokens (`Inter Tight`, `#f5f4f1`, `#0b0b0b`, `#ff5b14`, `1px` hairline grids), added `BREW15` coupon + `BOGO > ₹1099` slideshow & bottom offer cards, and refined 375 px mobile responsiveness.
4. **Stage 1 Deep Audit & Stage 2 Fixes:**
   - Ran `EXPLAIN QUERY PLAN`, live HTTP fuzzing, and 10-thread concurrency stress tests.
   - Caught & fixed: `SCAN orders` index bypass (`COLLATE NOCASE` + `OR`), client-trusted order totals (`POST /api/orders`), unauthenticated Team Ops endpoints, 10-thread `Errno 54` connection resets, `500` errors on non-numeric query/body params, stale coupon UI state, and unused frontend npm packages.
   - Wrote automated `tests/test_app.py` suite covering security, edge cases, and DB indexing.
5. **Final Independent Audit, Razorpay Integration & Hardening:**
   - Verified end-to-end compliance against the original PDF, simulated a clean fresh-clone developer setup in an isolated temporary workspace, and ran security/secret scans (`0` leaks, `0` npm prod vulnerabilities).
   - Wired Razorpay Test-Mode Checkout (`POST /api/payment/razorpay/order`, `POST /api/payment/razorpay/verify` with `HMAC-SHA256`, replay protection, and `/api/orders` online-bypass block) plus Cart modal integration.
   - Applied final audit polish: removed UI default PIN hint, added sliding-window brute-force rate limiting to `POST /api/admin/login`, unified SQL delayed-shipment clock parity with `_clock_now()`, cleaned up UI timers, and verified `11/11` tests in `tests/test_app.py` + `vite build`.
