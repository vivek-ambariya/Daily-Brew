"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownToLine, ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Lock, LogOut, RefreshCw, Search, Send, X } from "lucide-react";

export interface OrderRecord {
  order_id: string;
  customer_phone: string;
  customer_name: string;
  created_at: string;
  status: "packed" | "shipped" | "delivered" | "returned";
  courier: string;
  awb: string;
  pincode: string;
  items: string;
  total: number;
  shipped_over_7_days: boolean;
}

export interface TicketRecord {
  ticket_id: string;
  customer_phone: string;
  created_at: string;
  channel: string;
  message: string;
  status: "open" | "closed";
  sent_reply?: string | null;
  latest_order: OrderRecord | null;
  suggested_reply: string;
  open_ticket_count: number;
  multi_open_tickets: boolean;
}

export interface StatsRecord {
  total_orders: number;
  open_tickets: number;
  delayed_shipments: number;
  multi_ticket_customers: number;
  status_breakdown: Record<string, number>;
  status_revenue: Record<string, number>;
  gross_sales: number;
  net_sales: number;
  delivered_sales: number;
  returned_sales: number;
  estimated_profit: number;
  avg_order_value: number;
  daily_sales: { day: string; orders: number; revenue: number }[];
}

export interface AuditLogRecord {
  id: number;
  created_at: string;
  action: string;
  entity_id: string;
  detail: string;
}

export interface GlassyDashboardProps {
  workspaceName?: string;
  onOpenStore?: () => void;
}

type View = "command" | "support" | "analytics";
type OrderFilter = "all" | "delivered" | "shipped" | "packed" | "returned" | "delayed";

const VIEWS: { id: View; index: string; label: string; description: string }[] = [
  { id: "command", index: "01", label: "Sales & Orders", description: "Total sales, net profit, delivery pipeline, and live status of every order." },
  { id: "support", index: "02", label: "Support Desk", description: "Lookup by phone, order ID, or AWB and edit suggested replies." },
  { id: "analytics", index: "03", label: "Indexing & Audit", description: "SQLite B-tree index performance, SLA flags, and live audit trail." },
];

const inr = (n: number | undefined) =>
  n === undefined ? "—" : `₹${Math.round(n).toLocaleString("en-IN")}`;

function OrderJourney({ status }: { status: OrderRecord["status"] }) {
  if (status === "returned") {
    return (
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--orange)]">
        <span className="h-1.5 w-1.5 rounded-full bg-[var(--orange)]" />
        <span>PACKED → SHIPPED → RETURNED</span>
      </div>
    );
  }
  const step = status === "packed" ? 1 : status === "shipped" ? 2 : 3;
  return (
    <div className="flex items-center gap-1.5 text-[11px] font-medium">
      <span className={step >= 1 ? "text-[var(--fg)] font-semibold" : "text-[var(--faint)]"}>Packed</span>
      <span className="text-[var(--faint)]">→</span>
      <span className={step >= 2 ? "text-[var(--fg)] font-semibold" : "text-[var(--faint)]"}>In Transit</span>
      <span className="text-[var(--faint)]">→</span>
      <span className={step >= 3 ? "inline-flex items-center gap-1 font-semibold text-[var(--fg)]" : "text-[var(--faint)]"}>
        {step >= 3 && <span className="h-1.5 w-1.5 rounded-full bg-[#10b981]" />}
        Delivered
      </span>
    </div>
  );
}

const TOKEN_STORAGE_KEY = "daily_brew_ops_token";

const safeCsvCell = (val: string | number) => {
  const s = String(val ?? "");
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export function GlassyDashboard({
  workspaceName = "DAILY BREW",
  onOpenStore,
}: GlassyDashboardProps) {
  const [adminToken, setAdminToken] = useState<string | null>(() =>
    typeof window !== "undefined" ? sessionStorage.getItem(TOKEN_STORAGE_KEY) : null,
  );
  const [pinInput, setPinInput] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [view, setView] = useState<View>("command");
  const [stats, setStats] = useState<StatsRecord | null>(null);
  const [tickets, setTickets] = useState<TicketRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [orderFilter, setOrderFilter] = useState<OrderFilter>("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [orderPage, setOrderPage] = useState(0);
  const [ordersData, setOrdersData] = useState<{ total: number; orders: OrderRecord[] }>({ total: 0, orders: [] });
  const [hoveredDay, setHoveredDay] = useState<{ day: string; orders: number; revenue: number } | null>(null);

  const [query, setQuery] = useState("");
  const [searchResult, setSearchResult] = useState<{
    customer_phone: string | null;
    open_ticket_count: number;
    multi_open_tickets: boolean;
    orders: OrderRecord[];
  } | null>(null);
  const [searching, setSearching] = useState(false);

  const pageSize = 15;

  const logout = useCallback(() => {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    setAdminToken(null);
  }, []);

  const authFetch = useCallback(async (url: string, init: RequestInit = {}) => {
    if (!adminToken) throw new Error("Authentication required");
    const res = await fetch(url, {
      ...init,
      headers: {
        ...(init.headers || {}),
        "X-Admin-Token": adminToken,
      },
    });
    if (res.status === 401) {
      logout();
      throw new Error("Session expired. Please sign in again.");
    }
    return res;
  }, [adminToken, logout]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinInput.trim() || authLoading) return;
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Invalid PIN");
      sessionStorage.setItem(TOKEN_STORAGE_KEY, data.token);
      setAdminToken(data.token);
      setPinInput("");
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setAuthLoading(false);
    }
  };

  const loadOrders = useCallback(async (signal?: AbortSignal) => {
    if (!adminToken) return;
    try {
      const qs = new URLSearchParams({
        status: orderFilter,
        q: orderSearch.trim(),
        limit: String(pageSize),
        offset: String(orderPage * pageSize),
      });
      const res = await authFetch(`/api/orders?${qs.toString()}`, { signal });
      if (!res.ok) throw new Error("Failed to load orders");
      const data = await res.json();
      setOrdersData({ total: data.total, orders: data.orders });
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(err instanceof Error ? err.message : "Failed to load orders");
      }
    }
  }, [adminToken, authFetch, orderFilter, orderSearch, orderPage]);

  const loadData = useCallback(async (signal?: AbortSignal) => {
    if (!adminToken) return;
    try {
      const [sRes, tRes, aRes] = await Promise.all([
        authFetch("/api/stats", { signal }),
        authFetch("/api/tickets", { signal }),
        authFetch("/api/audit", { signal }),
      ]);
      if (!sRes.ok || !tRes.ok || !aRes.ok) throw new Error("Failed to load dashboard data");
      const sData: StatsRecord = await sRes.json();
      const tData: { tickets: TicketRecord[] } = await tRes.json();
      const aData: { logs: AuditLogRecord[] } = await aRes.json();
      setStats(sData);
      setTickets(tData.tickets);
      setAuditLogs(aData.logs);
      setError(null);
      setSelectedTicketId((prev) => {
        if (prev && tData.tickets.some((t) => t.ticket_id === prev)) return prev;
        const firstOpen = tData.tickets.find((t) => t.status === "open") ?? tData.tickets[0];
        if (firstOpen) setReplyDraft(firstOpen.suggested_reply);
        return firstOpen?.ticket_id ?? null;
      });
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        setError(err instanceof Error ? err.message : "Backend connection issue");
      }
    }
  }, [adminToken, authFetch]);

  useEffect(() => {
    if (!adminToken) return;
    const controller = new AbortController();
    loadData(controller.signal);
    const timer = window.setInterval(() => loadData(controller.signal), 4000);
    const onFocus = () => loadData(controller.signal);
    window.addEventListener("focus", onFocus);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", onFocus);
    };
  }, [adminToken, loadData]);

  useEffect(() => {
    if (!adminToken) return;
    const controller = new AbortController();
    loadOrders(controller.signal);
    return () => controller.abort();
  }, [adminToken, loadOrders]);

  const selectedTicket = tickets.find((t) => t.ticket_id === selectedTicketId) ?? null;

  const lookupCustomer = async (qStr: string) => {
    if (!qStr.trim() || !adminToken) return;
    setSearching(true);
    setError(null);
    try {
      const res = await authFetch(`/api/search?q=${encodeURIComponent(qStr.trim())}`);
      if (!res.ok) throw new Error("Order lookup failed");
      setSearchResult(await res.json());
      setView("support");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Search failed");
    } finally {
      setSearching(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await lookupCustomer(query);
  };

  const handleSendReply = async () => {
    if (!selectedTicket || !replyDraft.trim() || !adminToken) return;
    setSending(true);
    setError(null);
    try {
      const res = await authFetch(`/api/tickets/${selectedTicket.ticket_id}/reply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reply: replyDraft }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Could not send reply");
      }
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reply failed");
    } finally {
      setSending(false);
    }
  };

  const exportCsv = () => {
    const rows = [
      ["Order ID", "Customer", "Phone", "Status", "Items", "Total (INR)", "Courier", "AWB", "Date"],
      ...ordersData.orders.map((o) => [
        o.order_id,
        o.customer_name,
        o.customer_phone,
        o.status,
        o.items,
        o.total,
        o.courier,
        o.awb,
        o.created_at,
      ]),
    ];
    const csv = rows.map((r) => r.map(safeCsvCell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "daily-brew-orders.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  if (!adminToken) {
    return (
      <div className="min-h-dvh bg-[var(--bg)] text-[var(--fg)]">
        <header className="border-b border-[var(--line)] bg-[var(--bg)]">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between px-4 md:px-8">
            {onOpenStore && (
              <button
                type="button"
                onClick={onOpenStore}
                className="flex h-9 items-center gap-1.5 rounded-full border border-[var(--line)] px-4 text-[13px] font-medium hover:border-[var(--fg)]"
              >
                <ArrowLeft className="size-3.5" />
                <span>Store</span>
              </button>
            )}
            <span className="eyebrow tnum">{workspaceName} · OPS AUTH</span>
          </div>
        </header>

        <main className="mx-auto max-w-md px-4 py-20">
          <div className="border border-[var(--line)] bg-[var(--panel)] p-8">
            <div className="mb-3 flex items-center gap-2">
              <Lock className="size-4 text-[var(--orange)]" />
              <span className="eyebrow">01 · INTERNAL SUPPORT ACCESS</span>
            </div>
            <h1 className="text-2xl font-medium tracking-tight">Operations Sign In</h1>
            <p className="mt-2 text-[14px] text-[var(--muted)]">
              Enter the support operations PIN to view customer orders, tickets, and audit logs.
            </p>
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <input
                type="password"
                value={pinInput}
                onChange={(e) => setPinInput(e.target.value)}
                placeholder="Enter Operations PIN"
                className="h-12 w-full border border-[var(--line)] bg-[var(--bg)] px-4 text-[15px] outline-none focus:border-[var(--fg)]"
              />
              {authError && (
                <p className="border-l-2 border-[var(--orange)] pl-3 text-[13px]">{authError}</p>
              )}
              <button
                type="submit"
                disabled={authLoading || !pinInput.trim()}
                className="flex h-12 w-full items-center justify-center rounded-full bg-[var(--fg)] text-[14px] font-medium text-[var(--bg)] hover:opacity-85 disabled:opacity-50"
              >
                {authLoading ? "Verifying..." : "Unlock Support Console"}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const current = VIEWS.find((v) => v.id === view)!;
  const breakdown = stats?.status_breakdown ?? {};
  const statusRev = stats?.status_revenue ?? {};
  const totalOrders = Math.max(1, stats?.total_orders ?? 1);
  const deliveredCount = breakdown.delivered ?? 0;
  const deliveryRate = Math.round((deliveredCount / totalOrders) * 100);
  const dailySales = stats?.daily_sales ?? [];
  const maxDailyRev = Math.max(1, ...dailySales.map((d) => d.revenue));
  const totalPages = Math.max(1, Math.ceil(ordersData.total / pageSize));

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--fg)]">
      <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--bg)]/85 backdrop-blur-md transition-colors duration-[600ms]">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-2 px-3 sm:h-16 sm:gap-4 sm:px-4 md:h-[72px] md:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {onOpenStore && (
              <button
                type="button"
                onClick={onOpenStore}
                className="flex h-8 shrink-0 items-center gap-1 rounded-full border border-[var(--line)] px-3 text-[12px] font-medium hover:border-[var(--fg)] sm:h-9 sm:gap-1.5 sm:px-4 sm:text-[13px]"
              >
                <ArrowLeft className="size-3.5" />
                <span>Store</span>
              </button>
            )}
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--orange)]" aria-hidden="true" />
            <span className="truncate text-[11px] font-semibold tracking-[0.12em] uppercase sm:text-[13px] sm:tracking-[0.14em]">
              <span className="sm:hidden">OPS</span>
              <span className="hidden sm:inline">{workspaceName} · OPS</span>
            </span>
          </div>

          <form onSubmit={handleSearch} className="hidden flex-1 max-w-md items-center gap-2 md:flex">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[var(--faint)]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search phone, order ID (DB10231), or AWB..."
                className="h-10 w-full border border-[var(--line)] bg-[var(--panel)] pr-4 pl-10 text-[13px] text-[var(--fg)] outline-none placeholder:text-[var(--faint)] focus:border-[var(--fg)]"
              />
            </div>
            <button
              type="submit"
              disabled={searching}
              className="flex h-10 items-center rounded-full bg-[var(--fg)] px-5 text-[13px] font-medium text-[var(--bg)] hover:opacity-85"
            >
              {searching ? "..." : "Lookup"}
            </button>
          </form>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => { loadData(); loadOrders(); }}
              aria-label="Refresh dashboard"
              className="grid size-8 place-items-center rounded-full border border-[var(--line)] hover:border-[var(--fg)] sm:size-9"
            >
              <RefreshCw className="size-3.5" />
            </button>
            <button
              type="button"
              onClick={exportCsv}
              className="flex h-8 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-[12px] font-medium hover:border-[var(--fg)] sm:h-9 sm:gap-2 sm:px-4 sm:text-[13px]"
            >
              <ArrowDownToLine className="size-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out of Operations Console"
              className="grid size-8 place-items-center rounded-full border border-[var(--line)] hover:border-[var(--fg)] sm:size-9"
            >
              <LogOut className="size-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-4 py-8 md:px-8 md:py-12">
        {error && (
          <p className="mb-6 border-l-2 border-[var(--orange)] pl-3 text-[14px] text-[var(--fg)]">{error}</p>
        )}

        <form onSubmit={handleSearch} className="mb-6 flex items-center gap-2 md:hidden">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Lookup phone, order ID, or AWB..."
            className="h-11 min-w-0 flex-1 border border-[var(--line)] bg-[var(--panel)] px-3.5 text-[13px] outline-none focus:border-[var(--fg)]"
          />
          <button
            type="submit"
            disabled={searching}
            className="flex h-11 shrink-0 items-center rounded-full bg-[var(--fg)] px-4 text-[12px] font-medium text-[var(--bg)]"
          >
            {searching ? "..." : "Lookup"}
          </button>
        </form>

        <div className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b border-[var(--line)] pb-6">
          <div>
            <div className="mb-3 flex items-center gap-3">
              <span className="eyebrow tnum">{current.index}</span>
              <span className="eyebrow">Daily Brew Command Console</span>
            </div>
            <h1 className="display-sm">{current.label}</h1>
            <p className="body-copy mt-2">{current.description}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {VIEWS.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => setView(v.id)}
                className={`flex h-9 items-center gap-2 rounded-full px-4 text-[13px] font-medium transition-colors ${
                  view === v.id
                    ? "bg-[var(--fg)] text-[var(--bg)]"
                    : "border border-[var(--line)] text-[var(--fg)] hover:border-[var(--fg)]"
                }`}
              >
                <span className="tnum opacity-70">{v.index}</span>
                <span>{v.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 01 SALES & ORDERS DASHBOARD */}
        {view === "command" && (
          <div className="space-y-8">
            {/* Financial & Delivery KPIs */}
            <div className="grid gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-4">
              <article className="flex flex-col justify-between gap-6 bg-[var(--bg)] p-6 transition-colors hover:bg-[var(--panel)]">
                <div className="flex items-start justify-between">
                  <span className="eyebrow tnum">01 · TOTAL SALES</span>
                  <span className="eyebrow tnum !text-[var(--fg)]">AOV {inr(stats?.avg_order_value)}</span>
                </div>
                <div>
                  <div className="display-sm tnum font-semibold">{inr(stats?.net_sales)}</div>
                  <div className="tnum mt-1.5 text-[13px] text-[var(--muted)]">
                    Gross: {inr(stats?.gross_sales)} · Returned: {inr(stats?.returned_sales)}
                  </div>
                </div>
              </article>

              <article className="flex flex-col justify-between gap-6 bg-[var(--bg)] p-6 transition-colors hover:bg-[var(--panel)]">
                <div className="flex items-start justify-between">
                  <span className="eyebrow tnum">02 · EST. NET PROFIT</span>
                  <span className="eyebrow !text-[var(--fg)]">42% MARGIN</span>
                </div>
                <div>
                  <div className="display-sm tnum font-semibold">{inr(stats?.estimated_profit)}</div>
                  <div className="tnum mt-1.5 text-[13px] text-[var(--muted)]">
                    Delivered Revenue: {inr(stats?.delivered_sales)}
                  </div>
                </div>
              </article>

              <article className="flex flex-col justify-between gap-6 bg-[var(--bg)] p-6 transition-colors hover:bg-[var(--panel)]">
                <div className="flex items-start justify-between">
                  <span className="eyebrow tnum">03 · DELIVERED</span>
                  <span className="eyebrow tnum !text-[var(--fg)]">{deliveryRate}% RATE</span>
                </div>
                <div>
                  <div className="display-sm tnum font-semibold">
                    {deliveredCount} <span className="text-[18px] text-[var(--muted)]">/ {stats?.total_orders ?? 0}</span>
                  </div>
                  <div className="tnum mt-1.5 text-[13px] text-[var(--muted)]">
                    In Transit: {breakdown.shipped ?? 0} · Packed: {breakdown.packed ?? 0}
                  </div>
                </div>
              </article>

              <article className="flex flex-col justify-between gap-6 bg-[var(--bg)] p-6 transition-colors hover:bg-[var(--panel)]">
                <div className="flex items-start justify-between">
                  <span className="eyebrow tnum">04 · SLA &amp; TICKETS</span>
                  <span className="eyebrow !text-[var(--orange)]">ATTENTION</span>
                </div>
                <div>
                  <div className="display-sm tnum font-semibold text-[var(--orange)]">{stats?.delayed_shipments ?? 0}</div>
                  <div className="tnum mt-1.5 text-[13px] text-[var(--muted)]">
                    Shipped &gt; 7d · Open Tickets: {stats?.open_tickets ?? 0}
                  </div>
                </div>
              </article>
            </div>

            {/* 14-Day Sales Chart + Fulfillment Revenue Breakdown */}
            <div className="grid gap-px border border-[var(--line)] bg-[var(--line)] lg:grid-cols-[1.25fr_1fr]">
              <section className="bg-[var(--bg)] p-6 sm:p-8">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="eyebrow tnum">01 · DAILY SALES (LAST 14 DAYS)</span>
                    <div className="tnum mt-1 text-[14px] font-medium">
                      {hoveredDay
                        ? `${hoveredDay.day} — ${inr(hoveredDay.revenue)} (${hoveredDay.orders} orders)`
                        : "Hover a bar to inspect daily revenue & volume"}
                    </div>
                  </div>
                  <span className="eyebrow tnum">{stats?.total_orders ?? 0} TOTAL</span>
                </div>

                <div
                  className="grid h-44 items-end gap-2 border-b border-[var(--line)] pt-4"
                  style={{ gridTemplateColumns: `repeat(${Math.max(1, dailySales.length)}, minmax(0, 1fr))` }}
                  onMouseLeave={() => setHoveredDay(null)}
                >
                  {dailySales.map((d) => {
                    const hPct = Math.max(8, Math.round((d.revenue / maxDailyRev) * 100));
                    const active = hoveredDay?.day === d.day;
                    return (
                      <button
                        key={d.day}
                        type="button"
                        onMouseEnter={() => setHoveredDay(d)}
                        onFocus={() => setHoveredDay(d)}
                        className="group flex h-full flex-col items-center justify-end outline-none"
                        aria-label={`${d.day}: ${inr(d.revenue)}, ${d.orders} orders`}
                      >
                        <span
                          className="w-full transition-colors"
                          style={{
                            height: `${hPct}%`,
                            backgroundColor: active ? "var(--orange)" : "var(--fg)",
                            opacity: active ? 1 : 0.85,
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="tnum mt-2 flex justify-between text-[11px] text-[var(--faint)]">
                  <span>{dailySales[0]?.day ?? ""}</span>
                  <span>{dailySales[Math.floor(dailySales.length / 2)]?.day ?? ""}</span>
                  <span>{dailySales[dailySales.length - 1]?.day ?? ""}</span>
                </div>
              </section>

              <section className="bg-[var(--bg)] p-6 sm:p-8">
                <div className="mb-5 flex items-center justify-between">
                  <span className="eyebrow tnum">02 · REVENUE &amp; STAGE SPLIT</span>
                  <button
                    type="button"
                    onClick={() => setView("support")}
                    className="flex h-8 items-center gap-1.5 rounded-full bg-[var(--fg)] px-3.5 text-[12px] font-medium text-[var(--bg)]"
                  >
                    <span>Support Desk</span>
                    <ArrowRight className="size-3" />
                  </button>
                </div>
                <div className="space-y-4">
                  {(["delivered", "shipped", "packed", "returned"] as const).map((st) => {
                    const count = breakdown[st] ?? 0;
                    const rev = statusRev[st] ?? 0;
                    const pct = Math.round((count / totalOrders) * 100);
                    return (
                      <div key={st}>
                        <div className="tnum mb-1.5 flex justify-between text-[13px] font-medium">
                          <span className="uppercase">{st}</span>
                          <span>{count} orders ({pct}%) · {inr(rev)}</span>
                        </div>
                        <div className="h-1.5 w-full bg-[var(--line)]">
                          <div
                            className="h-full"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: st === "returned" ? "var(--orange)" : "var(--fg)",
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Live Order Tracker Table: Each Order + Where It Has Reached */}
            <section className="border border-[var(--line)] bg-[var(--bg)]">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--line)] p-5">
                <div>
                  <span className="eyebrow tnum">03 · LIVE ORDER TRACKER ({ordersData.total} ORDERS)</span>
                  <h2 className="mt-1 text-[20px] font-medium">Each order &amp; current delivery stage</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {(
                    [
                      ["all", "All"],
                      ["delivered", "Delivered"],
                      ["shipped", "Shipped"],
                      ["packed", "Packed"],
                      ["returned", "Returned"],
                      ["delayed", "Delayed >7d"],
                    ] as [OrderFilter, string][]
                  ).map(([val, lbl]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setOrderFilter(val);
                        setOrderPage(0);
                      }}
                      className={`flex h-8 items-center rounded-full px-3.5 text-[12px] font-medium transition-colors ${
                        orderFilter === val
                          ? "bg-[var(--fg)] text-[var(--bg)]"
                          : "border border-[var(--line)] text-[var(--fg)] hover:border-[var(--fg)]"
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => {
                      setOrderSearch(e.target.value);
                      setOrderPage(0);
                    }}
                    placeholder="Filter ID, phone, item..."
                    className="h-9 w-full border border-[var(--line)] bg-[var(--panel)] px-3 text-[12px] outline-none focus:border-[var(--fg)] sm:h-8 sm:w-44"
                  />
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-[var(--line)] bg-[var(--panel)] text-[11px] uppercase tracking-wider text-[var(--faint)]">
                      <th className="px-5 py-3 font-medium">Order ID</th>
                      <th className="px-4 py-3 font-medium">Customer</th>
                      <th className="px-4 py-3 font-medium">Items &amp; Sale</th>
                      <th className="px-4 py-3 font-medium">Where Reached</th>
                      <th className="px-4 py-3 font-medium">Courier / AWB / Pin</th>
                      <th className="px-4 py-3 font-medium">Order Date</th>
                      <th className="px-5 py-3 font-medium">Flag</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--line)]">
                    {ordersData.orders.map((o) => (
                      <tr key={o.order_id} className="transition-colors hover:bg-[var(--panel)]">
                        <td className="tnum whitespace-nowrap px-4 py-3.5 font-semibold sm:px-5">
                          <button
                            type="button"
                            onClick={() => lookupCustomer(o.order_id)}
                            className="underline-offset-4 hover:underline"
                          >
                            {o.order_id}
                          </button>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div className="font-medium">{o.customer_name}</div>
                          <div className="tnum text-[12px] text-[var(--muted)]">{o.customer_phone}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <div>{o.items}</div>
                          <div className="tnum text-[12px] font-semibold">{inr(o.total)}</div>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <OrderJourney status={o.status} />
                        </td>
                        <td className="tnum whitespace-nowrap px-4 py-3.5 text-[12px] text-[var(--muted)]">
                          {o.courier ? `${o.courier} · ${o.awb}` : "Awaiting pickup"} · {o.pincode}
                        </td>
                        <td className="tnum whitespace-nowrap px-4 py-3.5 text-[12px] text-[var(--muted)]">
                          {o.created_at.replace("T", " ")}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 sm:px-5">
                          {o.shipped_over_7_days ? (
                            <span className="border-l-2 border-[var(--orange)] pl-2 text-[11px] font-semibold text-[var(--orange)]">
                              SHIPPED &gt; 7D
                            </span>
                          ) : (
                            <span className="eyebrow !text-[11px]">ON TRACK</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between border-t border-[var(--line)] px-5 py-3.5 text-[12px]">
                <span className="tnum text-[var(--muted)]">
                  Page {orderPage + 1} of {totalPages} ({ordersData.total} matching)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={orderPage === 0}
                    onClick={() => setOrderPage((p) => Math.max(0, p - 1))}
                    className="flex h-8 items-center gap-1 rounded-full border border-[var(--line)] px-3 disabled:opacity-40"
                  >
                    <ChevronLeft className="size-3.5" /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={orderPage + 1 >= totalPages}
                    onClick={() => setOrderPage((p) => p + 1)}
                    className="flex h-8 items-center gap-1 rounded-full border border-[var(--line)] px-3 disabled:opacity-40"
                  >
                    Next <ChevronRight className="size-3.5" />
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* 02 SUPPORT DESK */}
        {view === "support" && (
          <div className="space-y-8">
            {searchResult && (
              <section className="border border-[var(--line)] bg-[var(--panel)] p-6">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="eyebrow tnum">SEARCH RESULT</span>
                    <strong className="tnum text-[15px]">{searchResult.customer_phone ?? "Not found"}</strong>
                    {searchResult.multi_open_tickets && (
                      <span className="border-l-2 border-[var(--orange)] pl-2.5 text-[12px] font-semibold text-[var(--orange)]">
                        {searchResult.open_ticket_count} OPEN TICKETS
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setSearchResult(null)}
                    className="flex h-8 items-center gap-1 rounded-full border border-[var(--line)] px-3 text-[12px]"
                  >
                    <X className="size-3" /> Clear
                  </button>
                </div>

                {searchResult.orders.length === 0 ? (
                  <p className="border-l-2 border-[var(--orange)] pl-3 text-[14px] text-[var(--muted)]">
                    No matching customer, order ID, or AWB found.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[13px]">
                      <thead>
                        <tr className="border-y border-[var(--line)] text-[var(--faint)] uppercase">
                          <th className="py-2.5 pr-4 font-medium">Order ID</th>
                          <th className="py-2.5 pr-4 font-medium">Created (Newest First)</th>
                          <th className="py-2.5 pr-4 font-medium">Items</th>
                          <th className="py-2.5 pr-4 font-medium">Where Reached</th>
                          <th className="py-2.5 pr-4 font-medium">Courier / AWB</th>
                          <th className="py-2.5 font-medium">Flags</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {searchResult.orders.map((o) => (
                          <tr key={o.order_id}>
                            <td className="tnum py-3 pr-4 font-semibold">{o.order_id}</td>
                            <td className="tnum py-3 pr-4">{o.created_at.replace("T", " ")}</td>
                            <td className="py-3 pr-4">{o.items} ({inr(o.total)})</td>
                            <td className="py-3 pr-4"><OrderJourney status={o.status} /></td>
                            <td className="tnum py-3 pr-4">{o.courier ? `${o.courier} · ${o.awb}` : "—"}</td>
                            <td className="py-3">
                              {o.shipped_over_7_days && (
                                <span className="border-l-2 border-[var(--orange)] pl-2 text-[12px] font-semibold text-[var(--orange)]">
                                  SHIPPED &gt; 7D
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            )}

            <div className="grid gap-px border border-[var(--line)] bg-[var(--line)] lg:grid-cols-[1fr_1.25fr]">
              <section className="divide-y divide-[var(--line)] bg-[var(--bg)]">
                <div className="flex items-center justify-between p-5">
                  <span className="eyebrow tnum">01 · TICKETS ({tickets.length})</span>
                  <span className="eyebrow tnum">AUTO-SYNC 4S</span>
                </div>
                {tickets.map((t) => (
                  <button
                    key={t.ticket_id}
                    type="button"
                    onClick={() => {
                      setSelectedTicketId(t.ticket_id);
                      setReplyDraft(t.suggested_reply);
                    }}
                    className={`w-full p-5 text-left transition-colors ${
                      selectedTicket?.ticket_id === t.ticket_id ? "bg-[var(--panel)]" : "hover:bg-[var(--panel)]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="tnum text-[14px] font-semibold">{t.ticket_id} · {t.customer_phone}</span>
                      <span className="eyebrow tnum !text-[var(--fg)]">{t.status}</span>
                    </div>
                    <p className="mt-1.5 text-[13px] text-[var(--muted)]">"{t.message}"</p>
                    <div className="mt-2.5 flex flex-wrap gap-3">
                      {t.multi_open_tickets && (
                        <span className="border-l-2 border-[var(--orange)] pl-2 text-[11px] font-semibold text-[var(--orange)]">
                          &gt;1 OPEN TICKET ({t.open_ticket_count})
                        </span>
                      )}
                      {t.latest_order?.shipped_over_7_days && (
                        <span className="border-l-2 border-[var(--orange)] pl-2 text-[11px] font-semibold text-[var(--orange)]">
                          SHIPPED &gt; 7D
                        </span>
                      )}
                    </div>
                  </button>
                ))}
              </section>

              <section className="bg-[var(--bg)] p-6 sm:p-8">
                {selectedTicket ? (
                  <div className="space-y-6">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="eyebrow tnum">02 · TICKET {selectedTicket.ticket_id} ({selectedTicket.channel})</span>
                        <h2 className="mt-2 text-[22px] font-medium">Customer {selectedTicket.customer_phone}</h2>
                      </div>
                      {selectedTicket.status === "closed" && (
                        <span className="eyebrow border border-[var(--line)] px-3 py-1.5 !text-[var(--fg)]">CLOSED</span>
                      )}
                    </div>

                    {selectedTicket.latest_order && (
                      <div className="border border-[var(--line)] bg-[var(--panel)] p-4 text-[13px]">
                        <div className="flex items-center justify-between font-semibold">
                          <span className="tnum">Latest Order: {selectedTicket.latest_order.order_id}</span>
                          <span className="uppercase">{selectedTicket.latest_order.status}</span>
                        </div>
                        <div className="mt-1 text-[var(--muted)]">
                          {selectedTicket.latest_order.items} · {inr(selectedTicket.latest_order.total)}
                          {selectedTicket.latest_order.courier &&
                            ` · ${selectedTicket.latest_order.courier} (${selectedTicket.latest_order.awb})`}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="eyebrow mb-2.5 block">Suggested Reply (Editable)</label>
                      <textarea
                        rows={5}
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        className="w-full border border-[var(--line)] bg-[var(--panel)] p-4 text-[14px] text-[var(--fg)] outline-none focus:border-[var(--fg)]"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={sending || !replyDraft.trim()}
                      onClick={handleSendReply}
                      className="flex h-12 items-center gap-2 rounded-full bg-[var(--fg)] px-7 text-[14px] font-medium text-[var(--bg)] transition-opacity hover:opacity-85 disabled:opacity-50"
                    >
                      <Send className="size-3.5" />
                      <span>{sending ? "Sending..." : "Send Reply & Close Ticket"}</span>
                    </button>
                  </div>
                ) : (
                  <p className="body-copy">Select a ticket from the queue to inspect and reply.</p>
                )}
              </section>
            </div>
          </div>
        )}

        {/* 03 INDEXING & AUDIT */}
        {view === "analytics" && (
          <div className="space-y-8">
            <div className="grid gap-px border border-[var(--line)] bg-[var(--line)] md:grid-cols-2">
              <section className="bg-[var(--bg)] p-8">
                <span className="eyebrow tnum">01 · SCALING TO 1 LAKH ORDERS</span>
                <h2 className="mt-3 text-[24px] font-medium">SQLite B-Tree Indexes</h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[var(--muted)]">
                  With 100,000 rows, a linear CSV scan degrades to O(N). Our SQLite backend maintains B-tree indexes on{" "}
                  <code className="text-[var(--fg)]">customer_phone</code>, <code className="text-[var(--fg)]">order_id</code>,{" "}
                  <code className="text-[var(--fg)]">awb</code>, and <code className="text-[var(--fg)]">created_at DESC</code>{" "}
                  for O(log N) sub-millisecond lookups.
                </p>
              </section>

              <section className="bg-[var(--bg)] p-8">
                <span className="eyebrow tnum">02 · ACTIVE FLAGS</span>
                <div className="tnum mt-5 divide-y divide-[var(--line)] border-y border-[var(--line)] text-[14px]">
                  <div className="flex justify-between py-3.5">
                    <span>Delayed Shipments (&gt;7 days)</span>
                    <strong className="text-[var(--orange)]">{stats?.delayed_shipments ?? 0}</strong>
                  </div>
                  <div className="flex justify-between py-3.5">
                    <span>Customers with &gt;1 Open Ticket</span>
                    <strong className="text-[var(--orange)]">{stats?.multi_ticket_customers ?? 0}</strong>
                  </div>
                </div>
              </section>
            </div>

            <section className="border border-[var(--line)] bg-[var(--bg)] p-8">
              <div className="mb-4 flex items-center justify-between">
                <span className="eyebrow tnum">03 · DATABASE AUDIT LOG ({auditLogs.length})</span>
                <span className="eyebrow">WAL MODE · LIVE</span>
              </div>
              {auditLogs.length === 0 ? (
                <p className="text-[14px] text-[var(--muted)]">No audit events recorded yet.</p>
              ) : (
                <div className="divide-y divide-[var(--line)] border-t border-[var(--line)] text-[13px]">
                  {auditLogs.map((log) => (
                    <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                      <div className="flex items-center gap-3">
                        <span className="eyebrow tnum !text-[var(--orange)]">{log.action}</span>
                        <span className="tnum font-semibold">{log.entity_id}</span>
                        <span className="text-[var(--muted)]">{log.detail}</span>
                      </div>
                      <span className="eyebrow tnum">{log.created_at.replace("T", " ")}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default GlassyDashboard;
