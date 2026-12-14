"""Part C: Daily Brew 'Where is my order?' SQLite + HTTP JSON API server.
Zero external dependencies — uses Python stdlib sqlite3 + http.server."""
import base64
import csv
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import sys
import threading
import time
import urllib.error
import urllib.request
from collections import defaultdict, deque
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

import optimized as brew_buddy

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "daily_brew.db")
DATA_DIR = os.path.join(ROOT_DIR, "data")
REFERENCE_NOW = datetime(2026, 11, 28, 12, 0, 0)
MAX_BODY_BYTES = 64 * 1024
CHAT_MAX_CHARS = 500
CHAT_RATE_LIMIT = 20
LOGIN_RATE_LIMIT = 10
RATE_WINDOW_S = 60.0
TOKEN_TTL_S = 12 * 3600

_DB_LOCK = threading.Lock()
_RATE_LOCK = threading.Lock()
_PENDING_RZP_LOCK = threading.Lock()
_CHAT_HITS: dict[str, deque[float]] = defaultdict(deque)
_LOGIN_HITS: dict[str, deque[float]] = defaultdict(deque)
_PENDING_RZP_ORDERS: dict[str, dict] = {}
_TOKEN_SECRET = secrets.token_bytes(32)
RZP_SESSION_TTL_S = 1800

# Authoritative server-side catalog matching frontend Shelf products
PRODUCT_CATALOG = {
    "classic-cold-brew": {"short": "Classic Brew", "price": 540, "sizes": ["200 ml × 6", "200 ml × 12"]},
    "hazelnut-cold-brew": {"short": "Hazelnut Brew", "price": 590, "sizes": ["200 ml × 6", "200 ml × 12"]},
    "vanilla-concentrate": {"short": "Concentrate", "price": 499, "sizes": ["500 ml", "1000 ml"]},
    "nitro-brew": {"short": "Sparkling Brew", "price": 480, "sizes": ["200 ml × 4", "200 ml × 8"]},
    "chikmagalur-beans": {"short": "Arabica Beans", "price": 399, "sizes": ["250 g", "500 g"]},
    "french-press-roast": {"short": "Coarse Roast", "price": 379, "sizes": ["250 g", "500 g"]},
    "instant-classic": {"short": "Instant Classic", "price": 249, "sizes": ["50 g", "100 g"]},
    "instant-cardamom": {"short": "Cardamom Instant", "price": 279, "sizes": ["50 g", "100 g"]},
}

PHONE_RE = re.compile(r"^\d{10}$")
PINCODE_RE = re.compile(r"^\d{6}$")


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 64


def _admin_pin() -> str:
    return os.environ.get("OPS_ADMIN_PIN", "dailybrew2026")


def _allowed_origin() -> str:
    return os.environ.get("ALLOWED_ORIGIN", "http://localhost:5173")


def _razorpay_creds() -> tuple[str, str]:
    kid = os.environ.get("RAZORPAY_KEY_ID", "").strip()
    sec = os.environ.get("RAZORPAY_KEY_SECRET", "").strip()
    if kid.startswith("your_") or sec.startswith("your_"):
        return "", ""
    return kid, sec


def _razorpay_enabled() -> bool:
    kid, sec = _razorpay_creds()
    return bool(kid and sec)


def verify_razorpay_signature(rzp_order_id: str, rzp_payment_id: str, rzp_signature: str, secret: str) -> bool:
    if not (rzp_order_id and rzp_payment_id and rzp_signature and secret):
        return False
    msg = f"{rzp_order_id}|{rzp_payment_id}".encode("utf-8")
    expected = hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, rzp_signature)


def _razorpay_request(method: str, path: str, body: dict | None = None) -> dict:
    kid, sec = _razorpay_creds()
    if not (kid and sec):
        raise RuntimeError("Razorpay credentials are not configured")
    auth = base64.b64encode(f"{kid}:{sec}".encode("utf-8")).decode("ascii")
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(
        f"https://api.razorpay.com/v1{path}",
        data=data,
        headers={
            "Authorization": f"Basic {auth}",
            "Content-Type": "application/json",
            "User-Agent": "DailyBrew/1.0",
        },
        method=method,
    )
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode("utf-8"))


def _create_razorpay_order_remote(amount_paise: int, receipt: str, phone: str) -> dict:
    return _razorpay_request(
        "POST",
        "/orders",
        {
            "amount": amount_paise,
            "currency": "INR",
            "receipt": receipt,
            "notes": {"customer_phone": phone},
        },
    )


def _create_razorpay_link_remote(amount_paise: int, ref_id: str, name: str, phone: str, callback_url: str) -> dict:
    return _razorpay_request(
        "POST",
        "/payment_links",
        {
            "amount": amount_paise,
            "currency": "INR",
            "reference_id": ref_id,
            "description": "Daily Brew — Fresh Coffee Order",
            "customer": {"name": name, "contact": f"+91{phone}"},
            "callback_url": callback_url,
            "callback_method": "get",
        },
    )


def _fetch_razorpay_link_remote(plink_id: str) -> dict:
    return _razorpay_request("GET", f"/payment_links/{plink_id}")


def verify_razorpay_link_signature(
    plink_id: str, ref_id: str, plink_status: str, payment_id: str, signature: str, secret: str
) -> bool:
    if not (plink_id and ref_id and plink_status and payment_id and signature and secret):
        return False
    msg = f"{plink_id}|{ref_id}|{plink_status}|{payment_id}".encode("utf-8")
    expected = hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()
    return hmac.compare_digest(expected, signature)


def _save_pending_rzp(session_id: str, entry: dict) -> None:
    now_ts = time.time()
    entry["created_at"] = now_ts
    with _PENDING_RZP_LOCK:
        stale = [k for k, v in _PENDING_RZP_ORDERS.items() if now_ts - v["created_at"] > RZP_SESSION_TTL_S]
        for k in stale:
            del _PENDING_RZP_ORDERS[k]
        _PENDING_RZP_ORDERS[session_id] = entry


def issue_admin_token() -> str:
    exp = int(time.time()) + TOKEN_TTL_S
    payload = f"ops-admin:{exp}".encode("utf-8")
    sig = hmac.new(_TOKEN_SECRET, payload, hashlib.sha256).hexdigest()
    return f"{exp}.{sig}"


def verify_admin_token(token: str | None) -> bool:
    if not token or "." not in token:
        return False
    exp_str, sig = token.split(".", 1)
    try:
        exp = int(exp_str)
    except ValueError:
        return False
    if exp < int(time.time()):
        return False
    expected = hmac.new(_TOKEN_SECRET, f"ops-admin:{exp}".encode("utf-8"), hashlib.sha256).hexdigest()
    return hmac.compare_digest(sig, expected)


def _check_rate_limit(buckets: dict[str, deque[float]], client_ip: str, limit: int, window_s: float = RATE_WINDOW_S) -> bool:
    now = time.monotonic()
    with _RATE_LOCK:
        q = buckets[client_ip]
        while q and now - q[0] > window_s:
            q.popleft()
        if len(q) >= limit:
            return False
        q.append(now)
        return True


def get_conn() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=10000;")
    return conn


def ensure_schema(conn: sqlite3.Connection) -> None:
    conn.executescript("""
        CREATE TABLE IF NOT EXISTS orders (
            order_id TEXT PRIMARY KEY,
            customer_phone TEXT NOT NULL,
            customer_name TEXT NOT NULL,
            created_at TEXT NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('packed', 'shipped', 'delivered', 'returned')),
            courier TEXT,
            awb TEXT,
            pincode TEXT,
            items TEXT NOT NULL,
            total REAL NOT NULL CHECK(total >= 0)
        );
        CREATE INDEX IF NOT EXISTS idx_orders_id_nocase ON orders(order_id COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_orders_awb_nocase ON orders(awb COLLATE NOCASE);
        CREATE INDEX IF NOT EXISTS idx_orders_phone_created ON orders(customer_phone, created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
        CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

        CREATE TABLE IF NOT EXISTS tickets (
            ticket_id TEXT PRIMARY KEY,
            customer_phone TEXT NOT NULL,
            created_at TEXT NOT NULL,
            channel TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('open', 'closed')),
            sent_reply TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_tickets_phone ON tickets(customer_phone);
        CREATE INDEX IF NOT EXISTS idx_tickets_status_created ON tickets(status DESC, created_at DESC);

        CREATE TABLE IF NOT EXISTS audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            created_at TEXT NOT NULL,
            action TEXT NOT NULL,
            entity_id TEXT NOT NULL,
            detail TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(id DESC);
    """)


def init_db(force: bool = False) -> None:
    if force:
        for suffix in ("", "-wal", "-shm"):
            p = DB_PATH + suffix
            if os.path.exists(p):
                os.remove(p)
    already_exists = os.path.exists(DB_PATH)

    with get_conn() as conn:
        conn.execute("PRAGMA journal_mode=WAL;")
        ensure_schema(conn)

        if not already_exists:
            cur = conn.cursor()
            with open(os.path.join(DATA_DIR, "orders.csv"), encoding="utf-8") as f:
                order_rows = list(csv.DictReader(f))
                cur.executemany(
                    """INSERT OR IGNORE INTO orders
                       (order_id, customer_phone, customer_name, created_at, status, courier, awb, pincode, items, total)
                       VALUES (:order_id, :customer_phone, :customer_name, :created_at, :status, :courier, :awb, :pincode, :items, :total)""",
                    order_rows,
                )

            with open(os.path.join(DATA_DIR, "tickets.csv"), encoding="utf-8") as f:
                ticket_rows = list(csv.DictReader(f))
                cur.executemany(
                    """INSERT OR IGNORE INTO tickets
                       (ticket_id, customer_phone, created_at, channel, message, status)
                       VALUES (:ticket_id, :customer_phone, :created_at, :channel, :message, :status)""",
                    ticket_rows,
                )
            log_audit(cur, "db_seeded", "system", f"Seeded {len(order_rows)} orders and {len(ticket_rows)} tickets")
        conn.commit()


def log_audit(cur: sqlite3.Cursor, action: str, entity_id: str, detail: str) -> None:
    cur.execute(
        "INSERT INTO audit_logs (created_at, action, entity_id, detail) VALUES (?, ?, ?, ?)",
        (datetime.now().strftime("%Y-%m-%dT%H:%M:%S"), action, entity_id, detail),
    )


def _delayed_sql_clause() -> tuple[str, list[str]]:
    ref_iso = REFERENCE_NOW.strftime("%Y-%m-%dT%H:%M:%S")
    now_iso = _clock_now().strftime("%Y-%m-%dT%H:%M:%S")
    clause = "status = 'shipped' AND CAST(julianday(CASE WHEN created_at <= ? THEN ? ELSE ? END) - julianday(created_at) AS INTEGER) > 7"
    return clause, [ref_iso, ref_iso, now_iso]


def _clock_now() -> datetime:
    now = datetime.now()
    return now if now > REFERENCE_NOW else REFERENCE_NOW


def is_shipped_over_7_days(order: dict) -> bool:
    if order.get("status") != "shipped":
        return False
    try:
        created = datetime.fromisoformat(str(order["created_at"]))
    except (ValueError, TypeError, KeyError):
        return False
    ref = REFERENCE_NOW if created <= REFERENCE_NOW else _clock_now()
    return (ref - created).days > 7


def suggested_reply(order: dict | None) -> str:
    if not order:
        return "Hi! Could you please share your order ID so we can look up your shipment right away?"
    oid = order["order_id"]
    name = str(order["customer_name"]).split()[0]
    st = order["status"]
    if st == "packed":
        return f"Hi {name}, your order {oid} ({order['items']}) is packed and ready for dispatch! It will be picked up by our courier within 24 hours."
    if st == "shipped":
        delay_note = " We noticed it has been in transit for over 7 days and have escalated it with the courier." if is_shipped_over_7_days(order) else ""
        return f"Hi {name}, your order {oid} is on the way via {order['courier']} (AWB: {order['awb']}).{delay_note} Let us know if you need anything else!"
    if st == "delivered":
        return f"Hi {name}, your order {oid} was delivered via {order['courier']} (AWB: {order['awb']}). If you haven't received it, please let us know so we can investigate."
    if st == "returned":
        return f"Hi {name}, your order {oid} (AWB: {order['awb']}) was marked as returned to origin. Would you like us to re-ship it or process a full refund?"
    return f"Hi {name}, we are checking on your order {oid} and will update you shortly."


def enrich_order(row: sqlite3.Row) -> dict:
    d = dict(row)
    d["shipped_over_7_days"] = is_shipped_over_7_days(d)
    return d


def search_orders(query: str) -> dict:
    q = query.strip()
    if not q:
        return {"customer_phone": None, "open_ticket_count": 0, "multi_open_tickets": False, "orders": []}

    with get_conn() as conn:
        cur = conn.cursor()
        # Separate indexed lookups (avoids SQLite OR + COLLATE NOCASE full-table scan)
        row = (
            cur.execute("SELECT customer_phone FROM orders WHERE order_id = ? COLLATE NOCASE LIMIT 1", (q,)).fetchone()
            or cur.execute("SELECT customer_phone FROM orders WHERE awb = ? COLLATE NOCASE LIMIT 1", (q,)).fetchone()
            or cur.execute("SELECT customer_phone FROM orders WHERE customer_phone = ? LIMIT 1", (q,)).fetchone()
        )
        if not row:
            return {"customer_phone": None, "open_ticket_count": 0, "multi_open_tickets": False, "orders": []}

        phone = row["customer_phone"]
        orders = [
            enrich_order(r)
            for r in cur.execute(
                "SELECT * FROM orders WHERE customer_phone = ? ORDER BY created_at DESC",
                (phone,),
            ).fetchall()
        ]
        open_cnt = cur.execute(
            "SELECT COUNT(*) FROM tickets WHERE customer_phone = ? AND status = 'open'",
            (phone,),
        ).fetchone()[0]

    return {
        "customer_phone": phone,
        "open_ticket_count": open_cnt,
        "multi_open_tickets": open_cnt > 1,
        "orders": orders,
    }


def list_tickets() -> list[dict]:
    with get_conn() as conn:
        cur = conn.cursor()
        # Single CTE query eliminates N+1 per-ticket lookups
        rows = cur.execute("""
            WITH latest_orders AS (
                SELECT *,
                       ROW_NUMBER() OVER (PARTITION BY customer_phone ORDER BY created_at DESC) AS rn
                FROM orders
            ),
            open_counts AS (
                SELECT customer_phone, COUNT(*) AS open_cnt
                FROM tickets
                WHERE status = 'open'
                GROUP BY customer_phone
            )
            SELECT t.*,
                   COALESCE(oc.open_cnt, 0) AS open_ticket_count,
                   lo.order_id AS lo_order_id,
                   lo.customer_name AS lo_customer_name,
                   lo.created_at AS lo_created_at,
                   lo.status AS lo_status,
                   lo.courier AS lo_courier,
                   lo.awb AS lo_awb,
                   lo.pincode AS lo_pincode,
                   lo.items AS lo_items,
                   lo.total AS lo_total
            FROM tickets t
            LEFT JOIN latest_orders lo ON lo.customer_phone = t.customer_phone AND lo.rn = 1
            LEFT JOIN open_counts oc ON oc.customer_phone = t.customer_phone
            ORDER BY t.status DESC, t.created_at DESC
        """).fetchall()

        result = []
        for r in rows:
            latest_dict = None
            if r["lo_order_id"]:
                latest_dict = {
                    "order_id": r["lo_order_id"],
                    "customer_phone": r["customer_phone"],
                    "customer_name": r["lo_customer_name"],
                    "created_at": r["lo_created_at"],
                    "status": r["lo_status"],
                    "courier": r["lo_courier"],
                    "awb": r["lo_awb"],
                    "pincode": r["lo_pincode"],
                    "items": r["lo_items"],
                    "total": r["lo_total"],
                }
                latest_dict["shipped_over_7_days"] = is_shipped_over_7_days(latest_dict)

            open_cnt = int(r["open_ticket_count"])
            result.append({
                "ticket_id": r["ticket_id"],
                "customer_phone": r["customer_phone"],
                "created_at": r["created_at"],
                "channel": r["channel"],
                "message": r["message"],
                "status": r["status"],
                "sent_reply": r["sent_reply"],
                "latest_order": latest_dict,
                "suggested_reply": r["sent_reply"] or suggested_reply(latest_dict),
                "open_ticket_count": open_cnt,
                "multi_open_tickets": open_cnt > 1,
            })
        return result


def list_audit_logs(limit: int = 40) -> list[dict]:
    with get_conn() as conn:
        rows = conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT ?", (limit,)).fetchall()
        return [dict(r) for r in rows]


def list_orders(status_filter: str = "all", query: str = "", limit: int = 25, offset: int = 0) -> dict:
    with get_conn() as conn:
        cur = conn.cursor()
        clauses = []
        params: list = []
        sf = status_filter.strip().lower()
        if sf in ("packed", "shipped", "delivered", "returned"):
            clauses.append("status = ?")
            params.append(sf)
        elif sf == "delayed":
            d_clause, d_params = _delayed_sql_clause()
            clauses.append(d_clause)
            params.extend(d_params)

        q = query.strip()
        if q:
            clauses.append("(order_id LIKE ? OR customer_phone LIKE ? OR customer_name LIKE ? OR awb LIKE ? OR items LIKE ?)")
            like = f"%{q}%"
            params.extend([like, like, like, like, like])

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        total_matching = cur.execute(f"SELECT COUNT(*) FROM orders {where_sql}", params).fetchone()[0]
        rows = cur.execute(
            f"SELECT * FROM orders {where_sql} ORDER BY created_at DESC LIMIT ? OFFSET ?",
            [*params, limit, offset],
        ).fetchall()
    return {
        "total": total_matching,
        "limit": limit,
        "offset": offset,
        "orders": [enrich_order(r) for r in rows],
    }


def get_stats() -> dict:
    with get_conn() as conn:
        cur = conn.cursor()
        total_orders = cur.execute("SELECT COUNT(*) FROM orders").fetchone()[0]
        open_tickets = cur.execute("SELECT COUNT(*) FROM tickets WHERE status = 'open'").fetchone()[0]
        d_clause, d_params = _delayed_sql_clause()
        delayed_shipments = cur.execute(
            f"SELECT COUNT(*) FROM orders WHERE {d_clause}",
            d_params,
        ).fetchone()[0]
        multi_ticket_customers = cur.execute(
            "SELECT COUNT(*) FROM (SELECT customer_phone FROM tickets WHERE status = 'open' GROUP BY customer_phone HAVING COUNT(*) > 1)"
        ).fetchone()[0]
        status_rows = cur.execute(
            "SELECT status, COUNT(*) AS cnt, COALESCE(SUM(total), 0) AS rev FROM orders GROUP BY status"
        ).fetchall()
        status_breakdown = {r["status"]: r["cnt"] for r in status_rows}
        status_revenue = {r["status"]: round(r["rev"], 2) for r in status_rows}

        gross_sales = round(sum(r["rev"] for r in status_rows), 2)
        delivered_sales = status_revenue.get("delivered", 0.0)
        returned_sales = status_revenue.get("returned", 0.0)
        net_sales = round(gross_sales - returned_sales, 2)
        returned_count = status_breakdown.get("returned", 0)
        estimated_profit = round(max(0.0, net_sales * 0.42 - returned_count * 75), 2)
        avg_order_value = round(gross_sales / max(1, total_orders), 2)

        daily_rows = cur.execute(
            """SELECT SUBSTR(created_at, 1, 10) AS day,
                      COUNT(*) AS orders_count,
                      COALESCE(SUM(CASE WHEN status != 'returned' THEN total ELSE 0 END), 0) AS revenue
               FROM orders
               GROUP BY day
               ORDER BY day DESC
               LIMIT 14"""
        ).fetchall()
        daily_sales = [
            {"day": r["day"], "orders": r["orders_count"], "revenue": round(r["revenue"], 2)}
            for r in reversed(daily_rows)
        ]

    return {
        "total_orders": total_orders,
        "open_tickets": open_tickets,
        "delayed_shipments": delayed_shipments,
        "multi_ticket_customers": multi_ticket_customers,
        "status_breakdown": status_breakdown,
        "status_revenue": status_revenue,
        "gross_sales": gross_sales,
        "net_sales": net_sales,
        "delivered_sales": delivered_sales,
        "returned_sales": returned_sales,
        "estimated_profit": estimated_profit,
        "avg_order_value": avg_order_value,
        "daily_sales": daily_sales,
    }


def compute_authoritative_order(cart_items: list, coupon: str, payment_method: str) -> tuple[str, float, int, bool]:
    """Compute order summary and total server-side from PRODUCT_CATALOG."""
    if not isinstance(cart_items, list) or not cart_items:
        raise ValueError("Cart cannot be empty")

    subtotal = 0
    summary_parts = []
    first_short = "Cold Brew"
    for idx, entry in enumerate(cart_items):
        if not isinstance(entry, dict):
            raise ValueError("Invalid cart item")
        pid = str(entry.get("id", "")).strip()
        size = str(entry.get("size", "")).strip()
        try:
            qty = int(entry.get("qty", 0))
        except (TypeError, ValueError) as exc:
            raise ValueError("Invalid item quantity") from exc
        if pid not in PRODUCT_CATALOG or qty < 1 or qty > 20:
            raise ValueError("Invalid product or quantity")
        prod = PRODUCT_CATALOG[pid]
        if size not in prod["sizes"]:
            raise ValueError(f"Invalid size for {pid}")
        size_idx = prod["sizes"].index(size)
        unit_price = round(prod["price"] * (1.85 if size_idx > 0 else 1))
        subtotal += unit_price * qty
        if idx == 0:
            first_short = prod["short"]
        summary_parts.append(f"{prod['short']} ({size}) x{qty}")

    bogo_unlocked = subtotal > 1099
    coupon_norm = coupon.strip().upper()
    discount = 0
    if coupon_norm:
        if coupon_norm != "BREW15":
            raise ValueError("Invalid coupon code")
        if subtotal <= 499:
            raise ValueError("BREW15 requires subtotal above ₹499")
        discount = round(subtotal * 0.15)

    pm = payment_method.strip().lower()
    if pm not in ("online", "cod"):
        raise ValueError("Payment method must be online or cod")
    cod_fee = 40 if pm == "cod" else 0
    grand_total = float(max(0, subtotal - discount + cod_fee))

    summary = ", ".join(summary_parts)
    if discount > 0:
        summary += f" [BREW15 -₹{discount}]"
    if bogo_unlocked:
        summary += f" [+1 FREE {first_short} BOGO]"
    return summary, grand_total, discount, bogo_unlocked


def _next_ticket_id(cur: sqlite3.Cursor) -> str:
    row = cur.execute(
        "SELECT COALESCE(MAX(CAST(SUBSTR(ticket_id, 2) AS INTEGER)), 500) FROM tickets WHERE ticket_id LIKE 'T%'"
    ).fetchone()
    return f"T{int(row[0]) + 1}"


def _next_order_id(cur: sqlite3.Cursor) -> str:
    row = cur.execute(
        "SELECT COALESCE(MAX(CAST(SUBSTR(order_id, 3) AS INTEGER)), 10230) FROM orders WHERE order_id LIKE 'DB%'"
    ).fetchone()
    return f"DB{int(row[0]) + 1}"


def _validate_checkout_customer(payload: dict) -> tuple[str, str, str]:
    phone = str(payload.get("customer_phone", "")).strip()
    name = str(payload.get("customer_name", "")).strip()
    pincode = str(payload.get("pincode", "560034")).strip() or "560034"
    if len(name) < 2 or len(name) > 80:
        raise ValueError("Valid customer name (2–80 chars) is required")
    if not PHONE_RE.match(phone):
        raise ValueError("Valid 10-digit phone number is required")
    if not PINCODE_RE.match(pincode):
        raise ValueError("Valid 6-digit pin code is required")
    return name, phone, pincode


def _insert_order(
    name: str,
    phone: str,
    pincode: str,
    items: str,
    grand_total: float,
    audit_action: str,
    audit_detail: str,
) -> str:
    with _DB_LOCK, get_conn() as conn:
        cur = conn.cursor()
        order_id = _next_order_id(cur)
        created_at = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
        cur.execute(
            """INSERT INTO orders
               (order_id, customer_phone, customer_name, created_at, status, courier, awb, pincode, items, total)
               VALUES (?, ?, ?, ?, 'packed', '', '', ?, ?, ?)""",
            (order_id, phone, name, created_at, pincode, items, grand_total),
        )
        log_audit(cur, audit_action, order_id, audit_detail)
        conn.commit()
        return order_id


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def _cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", _allowed_origin())
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Admin-Token")
        self.send_header("X-Content-Type-Options", "nosniff")

    def _send_json(self, data, status=200):
        body = b"" if status == 204 else json.dumps(data).encode("utf-8")
        try:
            self.send_response(status)
            if status != 204:
                self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self._cors_headers()
            self.end_headers()
            if body:
                self.wfile.write(body)
        except (BrokenPipeError, ConnectionResetError):
            pass

    def _read_json(self):
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length < 0 or length > MAX_BODY_BYTES:
                return "TOO_LARGE"
            if length == 0:
                return {}
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except (ValueError, json.JSONDecodeError, UnicodeDecodeError):
            return None

    def _require_admin(self) -> bool:
        token = self.headers.get("X-Admin-Token")
        if not verify_admin_token(token):
            self._send_json({"error": "Admin authentication required"}, 401)
            return False
        return True

    def do_OPTIONS(self):
        self._send_json({}, 204)

    def do_GET(self):
        parsed = urlparse(self.path)
        try:
            if parsed.path in ("/api/search", "/api/orders", "/api/tickets", "/api/stats", "/api/audit"):
                if not self._require_admin():
                    return

            if parsed.path == "/api/search":
                q = parse_qs(parsed.query).get("q", [""])[0]
                self._send_json(search_orders(q))
            elif parsed.path == "/api/orders":
                qs = parse_qs(parsed.query)
                status_filter = qs.get("status", ["all"])[0]
                q = qs.get("q", [""])[0]
                try:
                    limit = int(qs.get("limit", ["25"])[0])
                    offset = int(qs.get("offset", ["0"])[0])
                except ValueError:
                    self._send_json({"error": "limit and offset must be integers"}, 400)
                    return
                limit = min(100, max(1, limit))
                offset = max(0, offset)
                self._send_json(list_orders(status_filter, q, limit, offset))
            elif parsed.path == "/api/tickets":
                self._send_json({"tickets": list_tickets()})
            elif parsed.path == "/api/stats":
                self._send_json(get_stats())
            elif parsed.path == "/api/audit":
                self._send_json({"logs": list_audit_logs()})
            elif parsed.path == "/api/payment/config":
                kid, _ = _razorpay_creds()
                enabled = _razorpay_enabled()
                self._send_json({"razorpay_enabled": enabled, "key_id": kid if enabled else ""})
            else:
                self._send_json({"error": "Not found"}, 404)
        except Exception as e:
            self._send_json({"error": f"Server error: {e}"}, 500)

    def do_POST(self):
        parsed = urlparse(self.path)
        try:
            payload = self._read_json()
            if payload == "TOO_LARGE":
                self._send_json({"error": "Payload too large"}, 413)
                return
            if payload is None or not isinstance(payload, dict):
                self._send_json({"error": "Invalid JSON body"}, 400)
                return

            if parsed.path == "/api/admin/login":
                client_ip = self.client_address[0] if self.client_address else "unknown"
                if not _check_rate_limit(_LOGIN_HITS, client_ip, LOGIN_RATE_LIMIT):
                    self._send_json({"error": "Too many login attempts. Please wait a minute."}, 429)
                    return
                pin = str(payload.get("pin", ""))
                if not hmac.compare_digest(pin, _admin_pin()):
                    self._send_json({"error": "Invalid operations PIN"}, 401)
                    return
                self._send_json({"token": issue_admin_token()})
            elif parsed.path == "/api/chat":
                client_ip = self.client_address[0] if self.client_address else "unknown"
                if not _check_rate_limit(_CHAT_HITS, client_ip, CHAT_RATE_LIMIT):
                    self._send_json({"error": "Rate limit exceeded. Please wait a minute."}, 429)
                    return
                message = str(payload.get("message", "")).strip()
                if not message:
                    self._send_json({"error": "Message cannot be empty"}, 400)
                    return
                if len(message) > CHAT_MAX_CHARS:
                    self._send_json({"error": f"Message exceeds {CHAT_MAX_CHARS} characters"}, 400)
                    return
                res = brew_buddy.answer(message, use_cache=True)
                self._send_json({
                    "reply": res["answer"],
                    "route": res.get("route", "optimized"),
                    "latency_s": res.get("latency_s", 0),
                    "input_tokens": res.get("input_tokens", 0),
                    "output_tokens": res.get("output_tokens", 0),
                })
            elif parsed.path == "/api/tickets":
                phone = str(payload.get("customer_phone", "")).strip()
                message = str(payload.get("message", "")).strip()
                channel = str(payload.get("channel", "web-chat")).strip() or "web-chat"
                if not PHONE_RE.match(phone):
                    self._send_json({"error": "Valid 10-digit phone number is required"}, 400)
                    return
                if not message or len(message) > 500:
                    self._send_json({"error": "Message must be 1–500 characters"}, 400)
                    return
                if channel not in ("web-chat", "whatsapp", "email"):
                    channel = "web-chat"
                with _DB_LOCK, get_conn() as conn:
                    cur = conn.cursor()
                    ticket_id = _next_ticket_id(cur)
                    created_at = datetime.now().strftime("%Y-%m-%dT%H:%M:%S")
                    cur.execute(
                        """INSERT INTO tickets (ticket_id, customer_phone, created_at, channel, message, status)
                           VALUES (?, ?, ?, ?, ?, 'open')""",
                        (ticket_id, phone, created_at, channel, message),
                    )
                    log_audit(cur, "ticket_created", ticket_id, f"Customer {phone} via {channel}: {message[:80]}")
                    conn.commit()
                self._send_json({"ok": True, "ticket_id": ticket_id}, 201)
            elif parsed.path == "/api/orders":
                try:
                    name, phone, pincode = _validate_checkout_customer(payload)
                    payment_method = str(payload.get("payment_method", "cod")).strip().lower()
                    coupon = str(payload.get("coupon", "")).strip()
                    items, grand_total, discount, bogo_unlocked = compute_authoritative_order(
                        payload.get("cart_items"), coupon, payment_method
                    )
                except ValueError as ve:
                    self._send_json({"error": str(ve)}, 400)
                    return

                if payment_method == "online" and _razorpay_enabled():
                    self._send_json({"error": "Online orders must be completed via Razorpay checkout"}, 400)
                    return

                order_id = _insert_order(
                    name,
                    phone,
                    pincode,
                    items,
                    grand_total,
                    "order_created",
                    f"{name} ({phone}) placed ₹{grand_total} ({payment_method})",
                )
                self._send_json({
                    "ok": True,
                    "order_id": order_id,
                    "status": "packed",
                    "total": grand_total,
                    "discount": discount,
                    "bogo_unlocked": bogo_unlocked,
                    "payment_method": payment_method,
                }, 201)
            elif parsed.path == "/api/payment/razorpay/order":
                if not _razorpay_enabled():
                    self._send_json({"error": "Razorpay is not configured on server"}, 503)
                    return
                try:
                    name, phone, pincode = _validate_checkout_customer(payload)
                    coupon = str(payload.get("coupon", "")).strip()
                    items, grand_total, discount, bogo_unlocked = compute_authoritative_order(
                        payload.get("cart_items"), coupon, "online"
                    )
                except ValueError as ve:
                    self._send_json({"error": str(ve)}, 400)
                    return

                amount_paise = int(round(grand_total * 100))
                receipt = f"db_{secrets.token_hex(6)}"
                try:
                    rzp_order = _create_razorpay_order_remote(amount_paise, receipt, phone)
                except urllib.error.HTTPError as he:
                    self._send_json({"error": f"Razorpay API rejected order ({he.code})"}, 502)
                    return
                except Exception as exc:
                    self._send_json({"error": f"Unable to reach Razorpay: {exc}"}, 502)
                    return

                rzp_order_id = rzp_order.get("id", "")
                if not rzp_order_id:
                    self._send_json({"error": "Invalid Razorpay order response"}, 502)
                    return

                _save_pending_rzp(rzp_order_id, {
                    "name": name,
                    "phone": phone,
                    "pincode": pincode,
                    "items": items,
                    "total": grand_total,
                    "discount": discount,
                    "bogo_unlocked": bogo_unlocked,
                    "amount_paise": amount_paise,
                })
                kid, _ = _razorpay_creds()
                self._send_json({
                    "razorpay_order_id": rzp_order_id,
                    "amount": amount_paise,
                    "currency": "INR",
                    "key_id": kid,
                    "total": grand_total,
                    "discount": discount,
                    "bogo_unlocked": bogo_unlocked,
                })
            elif parsed.path == "/api/payment/razorpay/link":
                if not _razorpay_enabled():
                    self._send_json({"error": "Razorpay is not configured on server"}, 503)
                    return
                try:
                    name, phone, pincode = _validate_checkout_customer(payload)
                    coupon = str(payload.get("coupon", "")).strip()
                    items, grand_total, discount, bogo_unlocked = compute_authoritative_order(
                        payload.get("cart_items"), coupon, "online"
                    )
                except ValueError as ve:
                    self._send_json({"error": str(ve)}, 400)
                    return

                amount_paise = int(round(grand_total * 100))
                ref_id = f"db_{secrets.token_hex(6)}"
                callback_url = str(payload.get("callback_url", "")).strip()
                allowed = _allowed_origin().rstrip("/")
                if not callback_url.startswith(allowed):
                    callback_url = f"{allowed}/"
                try:
                    link_res = _create_razorpay_link_remote(amount_paise, ref_id, name, phone, callback_url)
                except urllib.error.HTTPError as he:
                    self._send_json({"error": f"Razorpay Link API error ({he.code})"}, 502)
                    return
                except Exception as exc:
                    self._send_json({"error": f"Unable to create Razorpay link: {exc}"}, 502)
                    return

                plink_id = link_res.get("id", "")
                short_url = link_res.get("short_url", "")
                if not (plink_id and short_url):
                    self._send_json({"error": "Invalid Razorpay payment link response"}, 502)
                    return

                _save_pending_rzp(plink_id, {
                    "name": name,
                    "phone": phone,
                    "pincode": pincode,
                    "items": items,
                    "total": grand_total,
                    "discount": discount,
                    "bogo_unlocked": bogo_unlocked,
                    "amount_paise": amount_paise,
                })
                self._send_json({
                    "payment_link_id": plink_id,
                    "short_url": short_url,
                    "total": grand_total,
                    "discount": discount,
                    "bogo_unlocked": bogo_unlocked,
                })
            elif parsed.path == "/api/payment/razorpay/verify-link":
                _, sec = _razorpay_creds()
                if not sec:
                    self._send_json({"error": "Razorpay is not configured on server"}, 503)
                    return
                plink_id = str(payload.get("razorpay_payment_link_id", "")).strip()
                ref_id = str(payload.get("razorpay_payment_link_reference_id", "")).strip()
                plink_status = str(payload.get("razorpay_payment_link_status", "")).strip()
                payment_id = str(payload.get("razorpay_payment_id", "")).strip()
                signature = str(payload.get("razorpay_signature", "")).strip()
                if not verify_razorpay_link_signature(plink_id, ref_id, plink_status, payment_id, signature, sec):
                    self._send_json({"error": "Payment link signature verification failed"}, 400)
                    return
                if plink_status != "paid":
                    self._send_json({"error": "Payment link is not marked paid"}, 400)
                    return
                with _PENDING_RZP_LOCK:
                    pending = _PENDING_RZP_ORDERS.pop(plink_id, None)
                if not pending or (time.time() - pending["created_at"] > RZP_SESSION_TTL_S):
                    self._send_json({"error": "Payment link session expired or already processed"}, 400)
                    return
                order_id = _insert_order(
                    pending["name"],
                    pending["phone"],
                    pending["pincode"],
                    f"{pending['items']} [RZP:{payment_id}]",
                    pending["total"],
                    "order_paid_razorpay",
                    f"{pending['name']} ({pending['phone']}) paid ₹{pending['total']} via Razorpay Link ({payment_id})",
                )
                self._send_json({
                    "ok": True,
                    "order_id": order_id,
                    "status": "packed",
                    "total": pending["total"],
                    "discount": pending["discount"],
                    "bogo_unlocked": pending["bogo_unlocked"],
                    "payment_method": "online",
                    "payment_id": payment_id,
                }, 201)
            elif parsed.path == "/api/payment/razorpay/verify":
                _, sec = _razorpay_creds()
                if not sec:
                    self._send_json({"error": "Razorpay is not configured on server"}, 503)
                    return
                rzp_order_id = str(payload.get("razorpay_order_id", "")).strip()
                rzp_payment_id = str(payload.get("razorpay_payment_id", "")).strip()
                rzp_signature = str(payload.get("razorpay_signature", "")).strip()
                if not verify_razorpay_signature(rzp_order_id, rzp_payment_id, rzp_signature, sec):
                    self._send_json({"error": "Payment signature verification failed"}, 400)
                    return

                with _PENDING_RZP_LOCK:
                    pending = _PENDING_RZP_ORDERS.pop(rzp_order_id, None)
                if not pending or (time.time() - pending["created_at"] > RZP_SESSION_TTL_S):
                    self._send_json({"error": "Payment session expired or already processed"}, 400)
                    return

                order_id = _insert_order(
                    pending["name"],
                    pending["phone"],
                    pending["pincode"],
                    f"{pending['items']} [RZP:{rzp_payment_id}]",
                    pending["total"],
                    "order_paid_razorpay",
                    f"{pending['name']} ({pending['phone']}) paid ₹{pending['total']} via Razorpay ({rzp_payment_id})",
                )
                self._send_json({
                    "ok": True,
                    "order_id": order_id,
                    "status": "packed",
                    "total": pending["total"],
                    "discount": pending["discount"],
                    "bogo_unlocked": pending["bogo_unlocked"],
                    "payment_method": "online",
                    "payment_id": rzp_payment_id,
                }, 201)
            elif parsed.path.startswith("/api/tickets/") and parsed.path.endswith("/reply"):
                if not self._require_admin():
                    return
                parts = parsed.path.split("/")
                if len(parts) != 5:
                    self._send_json({"error": "Not found"}, 404)
                    return
                ticket_id = parts[3]
                reply_text = str(payload.get("reply", "")).strip()
                if not reply_text or len(reply_text) > 1000:
                    self._send_json({"error": "Reply must be 1–1000 characters"}, 400)
                    return
                with _DB_LOCK, get_conn() as conn:
                    cur = conn.cursor()
                    cur.execute(
                        "UPDATE tickets SET status = 'closed', sent_reply = ? WHERE ticket_id = ?",
                        (reply_text, ticket_id),
                    )
                    if cur.rowcount == 0:
                        self._send_json({"error": f"Ticket {ticket_id} not found"}, 404)
                        return
                    log_audit(cur, "ticket_replied", ticket_id, f"Closed with reply: {reply_text[:80]}")
                    conn.commit()
                self._send_json({"ok": True, "ticket_id": ticket_id, "status": "closed"})
            else:
                self._send_json({"error": "Not found"}, 404)
        except Exception as e:
            self._send_json({"error": f"Server error: {e}"}, 500)

    def log_message(self, format, *args):
        pass


if __name__ == "__main__":
    init_db()
    port = int(os.environ.get("PORT", 8001))
    server = ReusableThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"Daily Brew Support API running on http://127.0.0.1:{port}")
    server.serve_forever()
