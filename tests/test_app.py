"""Comprehensive automated unit & API tests for Daily Brew backend (Part B + Part C)."""
import hashlib
import hmac
import json
import os
import sqlite3
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
from unittest.mock import patch

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND_DIR = os.path.join(ROOT_DIR, "backend")
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import app  # noqa: E402


class DailyBrewBackendTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls._orig_db_path = app.DB_PATH
        cls._tmp_dir = tempfile.TemporaryDirectory()
        app.DB_PATH = os.path.join(cls._tmp_dir.name, "test_daily_brew.db")
        app.init_db(force=True)
        cls.server = app.ReusableThreadingHTTPServer(("127.0.0.1", 0), app.Handler)
        cls.port = cls.server.server_address[1]
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.server.server_close()
        app.DB_PATH = cls._orig_db_path
        cls._tmp_dir.cleanup()

    def setUp(self):
        with app._RATE_LOCK:
            app._CHAT_HITS.clear()
            app._LOGIN_HITS.clear()

    def _request(self, path, method="GET", body=None, headers=None):
        url = f"http://127.0.0.1:{self.port}{path}"
        hdrs = dict(headers or {})
        data = None
        if body is not None:
            if isinstance(body, (dict, list)):
                data = json.dumps(body).encode("utf-8")
                hdrs.setdefault("Content-Type", "application/json")
            else:
                data = body
        req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                raw = resp.read().decode("utf-8")
                return resp.status, json.loads(raw) if raw else {}, resp.headers
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8")
            return err.code, json.loads(raw) if raw else {}, err.headers

    def _login(self):
        status, data, _ = self._request("/api/admin/login", method="POST", body={"pin": app._admin_pin()})
        self.assertEqual(status, 200)
        return data["token"]

    # 1. Seeded data & starter row integrity
    def test_starter_rows_and_indexes_present(self):
        with app.get_conn() as conn:
            orders_count = conn.execute("SELECT COUNT(*) FROM orders").fetchone()[0]
            self.assertGreaterEqual(orders_count, 1000)
            for oid in ("DB10231", "DB10232", "DB10233", "DB10234"):
                row = conn.execute("SELECT order_id FROM orders WHERE order_id = ?", (oid,)).fetchone()
                self.assertIsNotNone(row, f"Missing starter order {oid}")
            for tid in ("T501", "T502"):
                row = conn.execute("SELECT ticket_id FROM tickets WHERE ticket_id = ?", (tid,)).fetchone()
                self.assertIsNotNone(row, f"Missing starter ticket {tid}")

    # 2. Index usage verification (1 lakh order scalability)
    def test_explain_query_plan_uses_indexes_no_scan(self):
        with app.get_conn() as conn:
            plan_id = " ".join(
                r[3] for r in conn.execute("EXPLAIN QUERY PLAN SELECT * FROM orders WHERE order_id = ? COLLATE NOCASE", ("DB10231",)).fetchall()
            )
            plan_awb = " ".join(
                r[3] for r in conn.execute("EXPLAIN QUERY PLAN SELECT * FROM orders WHERE awb = ? COLLATE NOCASE", ("DL883201",)).fetchall()
            )
            plan_phone = " ".join(
                r[3] for r in conn.execute("EXPLAIN QUERY PLAN SELECT * FROM orders WHERE customer_phone = ? ORDER BY created_at DESC", ("9876500011",)).fetchall()
            )
            self.assertIn("USING INDEX idx_orders_id_nocase", plan_id)
            self.assertIn("USING INDEX idx_orders_awb_nocase", plan_awb)
            self.assertIn("USING INDEX idx_orders_phone_created", plan_phone)
            self.assertNotIn("SCAN orders", plan_id)
            self.assertNotIn("SCAN orders", plan_awb)
            self.assertNotIn("SCAN orders", plan_phone)
            self.assertNotIn("USE TEMP B-TREE", plan_phone)

    # 3. DB CHECK constraints
    def test_sqlite_check_constraints_enforced(self):
        with app.get_conn() as conn:
            with self.assertRaises(sqlite3.IntegrityError):
                conn.execute(
                    "INSERT INTO orders VALUES ('DB99999','9999999999','Bad','2026-11-28T10:00:00','invalid_status','','','560034','x',100)"
                )
            with self.assertRaises(sqlite3.IntegrityError):
                conn.execute(
                    "INSERT INTO orders VALUES ('DB99998','9999999999','Bad','2026-11-28T10:00:00','packed','','','560034','x',-50)"
                )

    # 4. Authoritative pricing calculations
    def test_authoritative_pricing_rules(self):
        # Classic Brew (540) x1 + BREW15 (15% off = 81) + Online (0) = 459
        items, total, discount, bogo = app.compute_authoritative_order(
            [{"id": "classic-cold-brew", "size": "200 ml × 6", "qty": 1}], "BREW15", "online"
        )
        self.assertEqual(discount, 81)
        self.assertEqual(total, 459.0)
        self.assertFalse(bogo)
        self.assertIn("BREW15", items)

        # Classic Brew larger size (540 * 1.85 = 999) + Instant Classic (249) = 1248 > 1099 -> BOGO!
        # Plus COD fee (+40) with no coupon = 1288
        items2, total2, discount2, bogo2 = app.compute_authoritative_order(
            [
                {"id": "classic-cold-brew", "size": "200 ml × 12", "qty": 1},
                {"id": "instant-classic", "size": "50 g", "qty": 1},
            ],
            "",
            "cod",
        )
        self.assertEqual(discount2, 0)
        self.assertTrue(bogo2)
        self.assertEqual(total2, 1288.0)
        self.assertIn("BOGO", items2)

        # BREW15 below/equal 499 must raise ValueError
        with self.assertRaises(ValueError):
            app.compute_authoritative_order([{"id": "vanilla-concentrate", "size": "500 ml", "qty": 1}], "BREW15", "online")

        # Unknown product / bad coupon / bad qty
        with self.assertRaises(ValueError):
            app.compute_authoritative_order([{"id": "fake-item", "size": "50 g", "qty": 1}], "", "online")
        with self.assertRaises(ValueError):
            app.compute_authoritative_order([{"id": "classic-cold-brew", "size": "200 ml × 6", "qty": 1}], "HACK99", "online")
        with self.assertRaises(ValueError):
            app.compute_authoritative_order([{"id": "classic-cold-brew", "size": "200 ml × 6", "qty": 0}], "", "online")

    # 5. Auth & security checks
    def test_admin_auth_required_and_token_lifecycle(self):
        for endpoint in ("/api/stats", "/api/orders", "/api/search?q=DB10231", "/api/tickets", "/api/audit"):
            st, _, _ = self._request(endpoint)
            self.assertEqual(st, 401, f"Expected 401 on unauthenticated {endpoint}")

        st_reply, _, _ = self._request("/api/tickets/T501/reply", method="POST", body={"reply": "hi"})
        self.assertEqual(st_reply, 401)

        st_bad_pin, _, _ = self._request("/api/admin/login", method="POST", body={"pin": "wrongpin"})
        self.assertEqual(st_bad_pin, 401)

        token = self._login()
        self.assertTrue(app.verify_admin_token(token))
        self.assertFalse(app.verify_admin_token("0.invalidsig"))
        self.assertFalse(app.verify_admin_token("badtoken"))

        st_stats, stats_body, hdrs = self._request("/api/stats", headers={"X-Admin-Token": token})
        self.assertEqual(st_stats, 200)
        self.assertEqual(hdrs.get("X-Content-Type-Options"), "nosniff")
        self.assertIn("total_orders", stats_body)
        self.assertIn("delayed_shipments", stats_body)

    # 6. SQLi resilience & search
    def test_search_sqli_safe_and_accurate(self):
        token = self._login()
        hdrs = {"X-Admin-Token": token}
        st, body, _ = self._request("/api/search?q=%27%20OR%201%3D1--", headers=hdrs)
        self.assertEqual(st, 200)
        self.assertEqual(body["orders"], [])

        st2, body2, _ = self._request("/api/search?q=db10231", headers=hdrs)
        self.assertEqual(st2, 200)
        self.assertEqual(body2["customer_phone"], "9876500011")
        self.assertGreaterEqual(len(body2["orders"]), 1)
        self.assertIn("DB10231", [o["order_id"] for o in body2["orders"]])
        self.assertTrue(all(o["customer_phone"] == "9876500011" for o in body2["orders"]))

    # 7. Input validations on public & admin endpoints
    def test_input_validation_errors(self):
        token = self._login()
        hdrs = {"X-Admin-Token": token}

        # Non-integer limit/offset
        st, _, _ = self._request("/api/orders?limit=abc", headers=hdrs)
        self.assertEqual(st, 400)

        # Malformed JSON
        st_json, _, _ = self._request(
            "/api/tickets", method="POST", body=b"{not-json", headers={"Content-Type": "application/json"}
        )
        self.assertEqual(st_json, 400)

        # Invalid order phone / pincode / cart
        st_ord, _, _ = self._request(
            "/api/orders",
            method="POST",
            body={
                "customer_name": "A",
                "customer_phone": "123",
                "pincode": "abc",
                "cart_items": [{"id": "classic-cold-brew", "size": "200 ml × 6", "qty": 1}],
                "payment_method": "online",
            },
        )
        self.assertEqual(st_ord, 400)

        # Empty chat / oversized chat
        st_empty, _, _ = self._request("/api/chat", method="POST", body={"message": "   "})
        self.assertEqual(st_empty, 400)
        st_long, _, _ = self._request("/api/chat", method="POST", body={"message": "x" * 501})
        self.assertEqual(st_long, 400)

    # 8. End-to-end order creation, ticket workflow & audit logging
    def test_order_and_ticket_end_to_end(self):
        token = self._login()
        hdrs = {"X-Admin-Token": token}

        # Place COD order (works even when Razorpay keys are active)
        st_o, body_o, _ = self._request(
            "/api/orders",
            method="POST",
            body={
                "customer_name": "Vivek Test",
                "customer_phone": "9988776655",
                "pincode": "560034",
                "cart_items": [{"id": "classic-cold-brew", "size": "200 ml × 6", "qty": 1}],
                "coupon": "BREW15",
                "payment_method": "cod",
            },
        )
        self.assertEqual(st_o, 201)
        self.assertEqual(body_o["total"], 499.0)
        self.assertEqual(body_o["discount"], 81)

        # Raise ticket -> reply -> close -> audit check
        st_t, body_t, _ = self._request(
            "/api/tickets",
            method="POST",
            body={"customer_phone": "9988776655", "message": "Where is my parcel?", "channel": "web-chat"},
        )
        self.assertEqual(st_t, 201)
        tid = body_t["ticket_id"]

        st_r, body_r, _ = self._request(
            f"/api/tickets/{tid}/reply", method="POST", body={"reply": "Dispatched via Delhivery."}, headers=hdrs
        )
        self.assertEqual(st_r, 200)
        self.assertEqual(body_r["status"], "closed")

        st_404, _, _ = self._request(
            "/api/tickets/T999999/reply", method="POST", body={"reply": "hi"}, headers=hdrs
        )
        self.assertEqual(st_404, 404)

        st_a, body_a, _ = self._request("/api/audit", headers=hdrs)
        self.assertEqual(st_a, 200)
        entity_ids = [log["entity_id"] for log in body_a["logs"]]
        self.assertIn(body_o["order_id"], entity_ids)
        self.assertIn(tid, entity_ids)

    # 9. Chat endpoint & rate limiter
    def test_chat_success_and_rate_limit(self):
        fake_res = {"answer": "Keep chilled for 14 days.", "route": "cache", "latency_s": 0.01, "input_tokens": 0, "output_tokens": 0}
        with patch.object(app.brew_buddy, "answer", return_value=fake_res):
            for _ in range(app.CHAT_RATE_LIMIT):
                st, body, _ = self._request("/api/chat", method="POST", body={"message": "shelf life?"})
                self.assertEqual(st, 200)
                self.assertEqual(body["reply"], "Keep chilled for 14 days.")
            st_429, _, _ = self._request("/api/chat", method="POST", body={"message": "one more"})
            self.assertEqual(st_429, 429)

    # 10. Razorpay config, order creation, HMAC-SHA256 verification & replay protection
    def test_razorpay_order_and_hmac_verification(self):
        token = self._login()
        hdrs = {"X-Admin-Token": token}
        test_secret = "unit_test_secret_123"
        with patch.dict(os.environ, {"RAZORPAY_KEY_ID": "rzp_test_unit", "RAZORPAY_KEY_SECRET": test_secret}):
            st_cfg, cfg, _ = self._request("/api/payment/config")
            self.assertEqual(st_cfg, 200)
            self.assertTrue(cfg["razorpay_enabled"])
            self.assertEqual(cfg["key_id"], "rzp_test_unit")

            # Direct /api/orders online bypass must be rejected when Razorpay is active
            st_bypass, _, _ = self._request(
                "/api/orders",
                method="POST",
                body={
                    "customer_name": "Bypass Attempt",
                    "customer_phone": "9988776655",
                    "pincode": "560034",
                    "cart_items": [{"id": "classic-cold-brew", "size": "200 ml × 6", "qty": 1}],
                    "payment_method": "online",
                },
            )
            self.assertEqual(st_bypass, 400)

            with patch.object(app, "_create_razorpay_order_remote", return_value={"id": "order_RzpUnit001"}):
                st_cr, cr_body, _ = self._request(
                    "/api/payment/razorpay/order",
                    method="POST",
                    body={
                        "customer_name": "Razorpay Buyer",
                        "customer_phone": "9988776644",
                        "pincode": "560034",
                        "cart_items": [{"id": "classic-cold-brew", "size": "200 ml × 6", "qty": 1}],
                        "coupon": "BREW15",
                    },
                )
            self.assertEqual(st_cr, 200)
            self.assertEqual(cr_body["razorpay_order_id"], "order_RzpUnit001")
            self.assertEqual(cr_body["amount"], 45900)

            # Tampered signature rejected
            st_bad, _, _ = self._request(
                "/api/payment/razorpay/verify",
                method="POST",
                body={
                    "razorpay_order_id": "order_RzpUnit001",
                    "razorpay_payment_id": "pay_Unit001",
                    "razorpay_signature": "bad_sig",
                },
            )
            self.assertEqual(st_bad, 400)

            # Valid HMAC signature accepted
            valid_sig = hmac.new(
                test_secret.encode("utf-8"), b"order_RzpUnit001|pay_Unit001", hashlib.sha256
            ).hexdigest()
            st_ok, ok_body, _ = self._request(
                "/api/payment/razorpay/verify",
                method="POST",
                body={
                    "razorpay_order_id": "order_RzpUnit001",
                    "razorpay_payment_id": "pay_Unit001",
                    "razorpay_signature": valid_sig,
                },
            )
            self.assertEqual(st_ok, 201)
            self.assertEqual(ok_body["total"], 459.0)
            self.assertEqual(ok_body["payment_id"], "pay_Unit001")

            # Replay same order_id rejected
            st_replay, _, _ = self._request(
                "/api/payment/razorpay/verify",
                method="POST",
                body={
                    "razorpay_order_id": "order_RzpUnit001",
                    "razorpay_payment_id": "pay_Unit001",
                    "razorpay_signature": valid_sig,
                },
            )
            self.assertEqual(st_replay, 400)

            st_a, body_a, _ = self._request("/api/audit", headers=hdrs)
            self.assertEqual(st_a, 200)
            self.assertTrue(any(l["action"] == "order_paid_razorpay" and l["entity_id"] == ok_body["order_id"] for l in body_a["logs"]))

            # Hosted Payment Link creation & signature verification
            with patch.object(
                app,
                "_create_razorpay_link_remote",
                return_value={"id": "plink_Unit001", "short_url": "https://rzp.io/rzp/testunit"},
            ):
                st_lnk, lnk_body, _ = self._request(
                    "/api/payment/razorpay/link",
                    method="POST",
                    body={
                        "customer_name": "Link Buyer",
                        "customer_phone": "9988776633",
                        "pincode": "560034",
                        "cart_items": [{"id": "classic-cold-brew", "size": "200 ml × 6", "qty": 1}],
                        "coupon": "BREW15",
                    },
                )
            self.assertEqual(st_lnk, 200)
            self.assertEqual(lnk_body["payment_link_id"], "plink_Unit001")
            link_sig = hmac.new(
                test_secret.encode("utf-8"), b"plink_Unit001|db_ref1|paid|pay_Link001", hashlib.sha256
            ).hexdigest()
            st_vlnk, vlnk_body, _ = self._request(
                "/api/payment/razorpay/verify-link",
                method="POST",
                body={
                    "razorpay_payment_link_id": "plink_Unit001",
                    "razorpay_payment_link_reference_id": "db_ref1",
                    "razorpay_payment_link_status": "paid",
                    "razorpay_payment_id": "pay_Link001",
                    "razorpay_signature": link_sig,
                },
            )
            self.assertEqual(st_vlnk, 201)
            self.assertEqual(vlnk_body["total"], 459.0)

    # 11. Admin login rate limiting & post-REFERENCE_NOW delayed SQL parity
    def test_login_rate_limit_and_delayed_clock_parity(self):
        for _ in range(app.LOGIN_RATE_LIMIT):
            st, _, _ = self._request("/api/admin/login", method="POST", body={"pin": "wrongpin"})
            self.assertEqual(st, 401)
        st_429, _, _ = self._request("/api/admin/login", method="POST", body={"pin": app._admin_pin()})
        self.assertEqual(st_429, 429)

        # Clear login bucket and verify post-REFERENCE_NOW delayed order SQL matches row helper
        with app._RATE_LOCK:
            app._LOGIN_HITS.clear()
        with app.get_conn() as conn:
            before = app.get_stats()["delayed_shipments"]
            conn.execute(
                "INSERT INTO orders VALUES ('DB99001','9876500099','Clock Parity','2026-12-01T10:00:00','shipped','Delhivery','DL99001','560034','Classic Brew',540)"
            )
            conn.commit()
        after = app.get_stats()["delayed_shipments"]
        delayed_list = app.list_orders(status_filter="delayed", query="DB99001")
        self.assertEqual(after, before + 1)
        self.assertEqual(delayed_list["total"], 1)
        self.assertTrue(delayed_list["orders"][0]["shipped_over_7_days"])


if __name__ == "__main__":
    unittest.main()
