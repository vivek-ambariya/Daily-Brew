import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, MessageCircle, Send, X } from "lucide-react";

type ChatMessage = {
  id: string;
  sender: "user" | "bot";
  text: string;
  meta?: string;
};

const QUICK_PROMPTS = [
  "cold brew kitne din chalega?",
  "How much caffeine in cold brew?",
  "Is it okay during pregnancy?",
  "Any discount code?",
];

export function BrewBuddyChat() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"chat" | "ticket">("chat");
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "Hello — I'm Brew Buddy. Ask anything about Daily Brew coffee, brewing, caffeine, offers, or your order (English or Hinglish).",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const [phone, setPhone] = useState("");
  const [ticketMsg, setTicketMsg] = useState("");
  const [ticketSent, setTicketSent] = useState<string | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    if (open && tab === "chat") {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading, open, tab]);

  const sendMessage = async (textOverride?: string) => {
    const q = (textOverride ?? input).trim();
    if (!q || loading) return;

    setMessages((prev) => [...prev, { id: `u-${Date.now()}`, sender: "user", text: q }]);
    if (!textOverride) setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: q }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) throw new Error(data.error || `Chat error (${res.status})`);
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: data.reply,
          meta: `${data.route} · ${data.input_tokens + data.output_tokens} TOK · ${data.latency_s}S`,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: "bot",
          text: err instanceof Error ? `Error: ${err.message}` : "Unable to reach Brew Buddy.",
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const submitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = phone.trim();
    const cleanMsg = ticketMsg.trim();
    if (!cleanPhone || !cleanMsg || loading) return;
    if (!/^\d{10}$/.test(cleanPhone)) {
      setTicketError("Please enter a valid 10-digit phone number.");
      return;
    }
    setLoading(true);
    setTicketSent(null);
    setTicketError(null);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customer_phone: cleanPhone, message: cleanMsg, channel: "web-chat" }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) throw new Error(data.error || `Could not create ticket (${res.status})`);
      setTicketSent(`Ticket ${data.ticket_id} logged in Support Ops.`);
      setPhone("");
      setTicketMsg("");
    } catch (err) {
      setTicketError(err instanceof Error ? err.message : "Failed to submit ticket");
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!open && (
        <div className="fixed right-4 bottom-4 z-50 sm:right-5 sm:bottom-5">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="flex h-11 items-center gap-2 rounded-full bg-[var(--fg)] px-4 text-[12px] font-medium text-[var(--bg)] shadow-lg transition-opacity hover:opacity-85 sm:h-12 sm:gap-2.5 sm:px-5 sm:text-[13px]"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--orange)]" aria-hidden="true" />
            <MessageCircle className="size-4" />
            <span>Brew Buddy</span>
          </button>
        </div>
      )}

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="bb-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[1px]"
              aria-hidden="true"
            />

            <motion.aside
              key="bb-sidebar"
              role="dialog"
              aria-modal="true"
              aria-label="Brew Buddy AI Assistant"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 360, damping: 36 }}
              className="fixed inset-0 z-[60] flex h-dvh w-full flex-col bg-[var(--bg)] text-[var(--fg)] shadow-2xl sm:left-auto sm:w-[440px] sm:border-l sm:border-[var(--line)] md:w-[480px] lg:w-[520px]"
            >
              {/* Top Header */}
              <div className="flex h-16 shrink-0 items-center justify-between border-b border-[var(--line)] bg-[var(--panel)] px-4 sm:px-5 md:h-[72px] md:px-6">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Back"
                    className="grid size-9 place-items-center rounded-full border border-[var(--line)] text-[var(--fg)] hover:border-[var(--fg)] sm:hidden"
                  >
                    <ArrowLeft className="size-4" />
                  </button>
                  <span className="h-2 w-2 rounded-full bg-[var(--orange)]" aria-hidden="true" />
                  <div>
                    <div className="text-[14px] font-semibold tracking-tight">BREW BUDDY</div>
                    <div className="eyebrow mt-0.5">01 · AI ASSISTANT</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close Brew Buddy sidebar"
                  className="hidden h-8 items-center gap-1.5 rounded-full border border-[var(--line)] px-3 text-[11px] font-medium text-[var(--muted)] transition-colors hover:border-[var(--fg)] hover:text-[var(--fg)] sm:flex"
                >
                  <span>ESC</span>
                  <X className="size-3.5" />
                </button>
              </div>

              {/* Hairline Mode Tabs */}
              <div className="grid shrink-0 grid-cols-2 gap-px border-b border-[var(--line)] bg-[var(--line)]">
                <button
                  type="button"
                  onClick={() => setTab("chat")}
                  className={`py-3 text-[12px] font-medium uppercase tracking-[0.08em] ${
                    tab === "chat" ? "bg-[var(--panel)] text-[var(--fg)]" : "bg-[var(--bg)] text-[var(--muted)]"
                  }`}
                >
                  01 · Ask AI
                </button>
                <button
                  type="button"
                  onClick={() => setTab("ticket")}
                  className={`py-3 text-[12px] font-medium uppercase tracking-[0.08em] ${
                    tab === "ticket" ? "bg-[var(--panel)] text-[var(--fg)]" : "bg-[var(--bg)] text-[var(--muted)]"
                  }`}
                >
                  02 · Raise Ticket
                </button>
              </div>

              {tab === "chat" ? (
                <>
                  <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                    {messages.map((m) => (
                      <div key={m.id} className={`flex flex-col ${m.sender === "user" ? "items-end" : "items-start"}`}>
                        <div
                          className={`max-w-[88%] px-4 py-3 text-[14px] leading-relaxed ${
                            m.sender === "user"
                              ? "bg-[var(--fg)] text-[var(--bg)]"
                              : "border border-[var(--line)] bg-[var(--panel)] text-[var(--fg)]"
                          }`}
                        >
                          {m.text}
                        </div>
                        {m.meta && <span className="eyebrow tnum mt-1.5 !text-[10px]">{m.meta}</span>}
                      </div>
                    ))}
                    {loading && <div className="eyebrow">Processing...</div>}
                    <div ref={messagesEndRef} />
                  </div>

                  <div className="flex shrink-0 gap-1.5 overflow-x-auto border-t border-[var(--line)] bg-[var(--panel)] px-4 py-2.5 sm:flex-wrap sm:py-3">
                    {QUICK_PROMPTS.map((qp) => (
                      <button
                        key={qp}
                        type="button"
                        onClick={() => sendMessage(qp)}
                        className="shrink-0 rounded-full border border-[var(--line)] px-3 py-1.5 text-[11px] text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendMessage();
                    }}
                    className="flex shrink-0 items-center gap-2.5 border-t border-[var(--line)] bg-[var(--panel)] p-3.5 sm:p-4"
                  >
                    <input
                      type="text"
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      placeholder="Ask in English or Hinglish..."
                      className="h-12 flex-1 border border-[var(--line)] bg-[var(--bg)] px-4 text-[14px] text-[var(--fg)] outline-none placeholder:text-[var(--faint)] focus:border-[var(--fg)]"
                    />
                    <button
                      type="submit"
                      disabled={loading || !input.trim()}
                      aria-label="Send message"
                      className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--fg)] text-[var(--bg)] transition-opacity hover:opacity-85 disabled:opacity-40"
                    >
                      <Send className="size-4" />
                    </button>
                  </form>
                </>
              ) : (
                <form onSubmit={submitTicket} className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
                  <p className="text-[14px] leading-relaxed text-[var(--muted)]">
                    Raise a ticket directly into the Support Ops dashboard.
                  </p>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone (e.g. 9876500011)"
                    className="h-12 w-full border border-[var(--line)] bg-[var(--panel)] px-4 text-[14px] outline-none placeholder:text-[var(--faint)] focus:border-[var(--fg)]"
                  />
                  <textarea
                    rows={5}
                    value={ticketMsg}
                    onChange={(e) => setTicketMsg(e.target.value)}
                    placeholder="Describe your order issue..."
                    className="w-full border border-[var(--line)] bg-[var(--panel)] p-4 text-[14px] outline-none placeholder:text-[var(--faint)] focus:border-[var(--fg)]"
                  />
                  {ticketSent && (
                    <p className="border-l-2 border-[var(--orange)] pl-3 text-[13px] text-[var(--fg)]">{ticketSent}</p>
                  )}
                  {ticketError && (
                    <p className="border-l-2 border-[var(--orange)] pl-3 text-[13px] text-[var(--orange)]">{ticketError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={loading || !phone.trim() || !ticketMsg.trim()}
                    className="flex h-12 w-full items-center justify-center rounded-full bg-[var(--fg)] text-[14px] font-medium text-[var(--bg)] transition-opacity hover:opacity-85 disabled:opacity-40"
                  >
                    {loading ? "Submitting..." : "Submit Support Ticket"}
                  </button>
                </form>
              )}
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
