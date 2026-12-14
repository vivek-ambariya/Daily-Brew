import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, Copy, ShoppingBag } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { CoffeePourMenu } from "@/components/ui/coffee-pour-menu";
import { Footer } from "@/components/ui/footer";

export interface CustomerHomeProps {
  onOrderCoffee: () => void;
  onOpenCart: () => void;
  onOpenDashboard: () => void;
  cartCount: number;
}

const STATS = [
  { index: "01", meta: "FOUNDED", value: "2000", label: "Brewing Since", detail: "26 years of estate roasting" },
  { index: "02", meta: "VOLUME", value: "1.2M+", label: "Cups Sold", detail: "Delivered across India" },
  { index: "03", meta: "ORIGIN", value: "100%", label: "Chikmagalur Arabica", detail: "Single-origin shade grown" },
  { index: "04", meta: "RATING", value: "4.9", label: "Customer Score", detail: "Across 32,000+ orders" },
];

const CATEGORIES = [
  {
    index: "01",
    meta: "FROM ₹540",
    title: "16-Hour Cold Brew",
    desc: "Slow-steeped in chilled filtered water for low acidity, zero added sugar, and ~150 mg caffeine per 200 ml serving.",
  },
  {
    index: "02",
    meta: "FROM ₹399",
    title: "Single-Origin Beans",
    desc: "Small-batch medium-dark Chikmagalur Arabica roasted weekly—available Whole Bean, French Press, or Pour-Over.",
  },
  {
    index: "03",
    meta: "FROM ₹249",
    title: "Instant Arabica",
    desc: "Freeze-dried micro-granules that dissolve in 10 seconds in hot water or chilled milk. ~60 mg caffeine per cup.",
  },
];

const PRINCIPLES = [
  {
    index: "01",
    meta: "HERITAGE",
    title: "Who We Are",
    desc: "Started in 2000 as a family roastery in Karnataka, Daily Brew ships fresh cold brew, beans, and instant coffee directly from estate to doorstep.",
  },
  {
    index: "02",
    meta: "COLD CHAIN",
    title: "2–6°C Freshness",
    desc: "Orders dispatch within 1–2 business days and deliver in 3–7 days. Cold brews stay crisp for 7 days once opened.",
  },
  {
    index: "03",
    meta: "SUPPORT",
    title: "Brew Buddy + Ops",
    desc: "Use the Brew Buddy chat at bottom-right to ask brewing, storage, or caffeine questions in English or Hinglish anytime.",
  },
];

const PROMO_SLIDES = [
  {
    id: "brew15",
    badge: "BREW15",
    text: "Special Offer · Use Code BREW15 for Flat 15% Off on orders above ₹499 · Free Prepaid Shipping",
    cta: "Claim 15% Off",
  },
  {
    id: "bogo",
    badge: "BOGO > ₹1,099",
    text: "Buy 1 Get 1 Free · Automatically unlocked on every order above ₹1,099 · Extra brew added free in cart",
    cta: "Unlock BOGO",
  },
];

export function CustomerHome({
  onOrderCoffee,
  onOpenCart,
  onOpenDashboard,
  cartCount,
}: CustomerHomeProps) {
  const [copied, setCopied] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const copyTimer = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setSlideIdx((s) => (s + 1) % PROMO_SLIDES.length), 4200);
    return () => {
      window.clearInterval(id);
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  const copyCode = () => {
    navigator.clipboard?.writeText("BREW15").catch(() => { });
    setCopied(true);
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopied(false), 1800);
  };

  const slide = PROMO_SLIDES[slideIdx];

  return (
    <div className="min-h-dvh bg-[var(--bg)] text-[var(--fg)]">
      {/* Highlighted Slideshow Offer Strip */}
      <div className="border-b border-[var(--line)] bg-[#0b0b0b] text-[#f5f4f1]">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-3 md:px-8">
          <div className="flex min-w-0 flex-1 items-start gap-2.5 overflow-hidden text-[11px] font-medium tracking-[0.03em] sm:items-center sm:text-[12px]">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#ff5b14] sm:mt-0" aria-hidden="true" />
            <AnimatePresence mode="wait">
              <motion.div
                key={slide.id}
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -8, opacity: 0 }}
                transition={{ duration: 0.25 }}
                className="flex flex-wrap items-center gap-1.5 uppercase sm:gap-2"
              >
                <strong className="bg-[#ff5b14] px-1.5 py-0.5 text-[10px] text-white sm:text-[11px]">{slide.badge}</strong>
                <span className="leading-snug">{slide.text}</span>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <div className="mr-1 flex items-center gap-1.5">
              {PROMO_SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  aria-label={`Promo slide ${idx + 1}`}
                  onClick={() => setSlideIdx(idx)}
                  className={`h-1.5 rounded-full transition-all ${idx === slideIdx ? "w-5 bg-[#ff5b14]" : "w-1.5 bg-white/35"}`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={copyCode}
                className="inline-flex h-7 items-center gap-1 rounded-full border border-white/25 px-2.5 text-[11px] font-medium hover:border-white sm:px-3"
              >
                {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
                <span>{copied ? "Copied" : "Copy BREW15"}</span>
              </button>
              <button
                type="button"
                onClick={onOrderCoffee}
                className="inline-flex h-7 items-center gap-1 rounded-full bg-[#ff5b14] px-2.5 text-[11px] font-semibold text-white hover:opacity-90 sm:px-3"
              >
                <span>{slide.cta}</span>
                <ArrowRight className="size-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Translucent Header */}
      <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--bg)]/85 backdrop-blur-md transition-colors duration-[600ms]">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center justify-between gap-2 px-3 sm:h-16 sm:px-4 md:h-[72px] md:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--orange)]" aria-hidden="true" />
            <span className="truncate text-[12px] font-semibold tracking-[0.12em] uppercase sm:text-[14px] sm:tracking-[0.14em]">
              Daily Brew
            </span>
            <span className="eyebrow tnum hidden lg:inline">EST. 2000</span>
          </div>

          <nav className="flex shrink-0 items-center gap-1.5 sm:gap-3 md:gap-5">
            <a href="#about-us" className="roll hidden text-[13px] font-medium md:inline-block">
              <span>About</span>
              <span aria-hidden="true">About</span>
            </a>
            <button
              type="button"
              onClick={onOrderCoffee}
              className="roll hidden text-[13px] font-medium md:inline-block"
            >
              <span>Shelf</span>
              <span aria-hidden="true">Shelf</span>
            </button>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="flex h-8 items-center rounded-full border border-[var(--line)] px-2.5 text-[11px] font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)] sm:h-9 sm:px-4 sm:text-[13px]"
            >
              <span className="sm:hidden">Ops</span>
              <span className="hidden sm:inline">Team Ops</span>
            </button>
            <button
              type="button"
              onClick={onOpenCart}
              className="flex h-8 items-center gap-1 rounded-full border border-[var(--line)] px-2.5 text-[11px] font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)] sm:h-9 sm:gap-2 sm:px-4 sm:text-[13px]"
            >
              <ShoppingBag className="size-3.5" />
              <span className="tnum">({cartCount})</span>
            </button>
            <button
              type="button"
              onClick={onOrderCoffee}
              className="flex h-8 items-center rounded-full bg-[var(--fg)] px-3 text-[11px] font-medium text-[var(--bg)] transition-opacity hover:opacity-85 sm:h-9 sm:px-5 sm:text-[13px]"
            >
              Buy Coffee
            </button>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden px-4 py-12 sm:py-16 md:px-8 md:py-24">
        {/* Restrained Cobalt Blue & Signal Orange Ambient Glows (~5%) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 right-[10%] h-80 w-80 rounded-full bg-[var(--blue)]/18 blur-[110px]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-28 right-[26%] h-72 w-72 rounded-full bg-[var(--orange)]/16 blur-[120px]"
        />

        <div className="relative mx-auto grid max-w-[1440px] items-stretch gap-10 lg:grid-cols-[0.88fr_1.12fr] lg:gap-12">
          <div>
            <div className="mb-6 flex items-center gap-3">
              <span className="eyebrow tnum">01</span>
              <span className="eyebrow">Chikmagalur Estate Coffee · Since 2000</span>
            </div>

            <h1 className="display max-w-[14ch]">
              Cold steeped for everyday clarity.
            </h1>

            <p className="body-copy mt-7">
              Founded in 2000, Daily Brew roasts and steeps 100% single-origin Chikmagalur Arabica
              with zero added sugar or preservatives—shipped fresh across India in 1–2 business days.
            </p>

            <div className="mt-10 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onOrderCoffee}
                className="flex h-12 items-center justify-center gap-2 rounded-full bg-[var(--fg)] px-7 text-[14px] font-medium text-[var(--bg)] transition-opacity hover:opacity-85"
              >
                <span>Buy Coffee on Shelf</span>
                <ArrowRight className="size-4" />
              </button>
              <a
                href="#about-us"
                className="flex h-12 items-center justify-center rounded-full border border-[var(--line)] px-7 text-[14px] font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
              >
                Read Our Story
              </a>
            </div>

            <p className="mt-6 border-l-2 border-[var(--orange)] pl-3 text-[14px] text-[var(--muted)]">
              Active offer: Flat 15% off orders above ₹499 with code <strong className="text-[var(--fg)]">BREW15</strong> · Free prepaid delivery.
            </p>
          </div>

          <div className="relative z-10 flex min-w-0">
            <CoffeePourMenu defaultValue="cappuccino" className="lg:min-h-[540px]" />
          </div>
        </div>
      </section>

      {/* 02 Track Record — 1px Hairline Grid */}
      <section className="border-t border-[var(--line)]">
        <div className="mx-auto max-w-[1360px] px-4 py-12 md:px-8">
          <div className="flex items-center gap-3">
            <span className="eyebrow tnum">02</span>
            <span className="eyebrow">Track Record Since 2000</span>
          </div>
        </div>
        <div className="grid gap-px border-y border-[var(--line)] bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((s) => (
            <article
              key={s.index}
              className="flex flex-col justify-between gap-10 bg-[var(--bg)] p-8 transition-colors duration-500 hover:bg-[var(--panel)]"
            >
              <div className="flex items-start justify-between">
                <span className="eyebrow tnum">{s.index}</span>
                <span className="eyebrow !text-[var(--fg)]">{s.meta}</span>
              </div>
              <div>
                <div className="display-sm tnum font-semibold">{s.value}</div>
                <div className="mt-2 text-[16px] font-medium">{s.label}</div>
                <p className="mt-1 text-[14px] text-[var(--muted)]">{s.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* 03 What We Sell — 1px Hairline Grid */}
      <section className="px-4 py-20 md:px-8 md:py-28">
        <div className="mx-auto max-w-[1360px]">
          <div className="mb-6 flex items-center gap-3">
            <span className="eyebrow tnum">03</span>
            <span className="eyebrow">What We Sell</span>
          </div>
          <div className="mb-12 flex flex-wrap items-end justify-between gap-6">
            <h2 className="display-sm max-w-[18ch]">Three core formats, brewed to order.</h2>
            <button
              type="button"
              onClick={onOrderCoffee}
              className="flex h-10 items-center gap-2 rounded-full border border-[var(--line)] px-5 text-[13px] font-medium transition-colors hover:border-[var(--fg)]"
            >
              <span>Open Full 8-Item Shelf</span>
              <ArrowRight className="size-3.5" />
            </button>
          </div>

          <div className="grid gap-px border border-[var(--line)] bg-[var(--line)] md:grid-cols-3">
            {CATEGORIES.map((cat) => (
              <article
                key={cat.index}
                className="flex flex-col justify-between gap-10 bg-[var(--bg)] p-8 transition-colors duration-500 hover:bg-[var(--panel)]"
              >
                <div className="flex items-start justify-between">
                  <span className="eyebrow tnum">{cat.index}</span>
                  <span className="eyebrow tnum !text-[var(--fg)]">{cat.meta}</span>
                </div>
                <div>
                  <h3 className="text-[26px] leading-tight font-medium tracking-[-0.025em]">{cat.title}</h3>
                  <p className="mt-3 max-w-[34ch] text-[15px] leading-snug text-[var(--muted)]">{cat.desc}</p>
                  <button
                    type="button"
                    onClick={onOrderCoffee}
                    className="mt-7 flex h-10 items-center gap-2 rounded-full border border-[var(--line)] px-5 text-[13px] font-medium transition-colors hover:border-[var(--fg)]"
                  >
                    <span>Buy on Shelf</span>
                    <ArrowRight className="size-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 04 About Us — 1px Hairline Grid */}
      <section id="about-us" className="border-t border-[var(--line)] px-4 py-20 md:px-8 md:py-28">
        <div className="mx-auto max-w-[1360px]">
          <div className="mb-6 flex items-center gap-3">
            <span className="eyebrow tnum">04</span>
            <span className="eyebrow">About Daily Brew</span>
          </div>
          <h2 className="display-sm max-w-[20ch]">Direct estate sourcing, honest numbers.</h2>

          <div className="mt-12 grid gap-px border border-[var(--line)] bg-[var(--line)] md:grid-cols-3">
            {PRINCIPLES.map((item) => (
              <article
                key={item.index}
                className="flex flex-col justify-between gap-10 bg-[var(--bg)] p-8 transition-colors duration-500 hover:bg-[var(--panel)]"
              >
                <div className="flex items-start justify-between">
                  <span className="eyebrow tnum">{item.index}</span>
                  <span className="eyebrow !text-[var(--fg)]">{item.meta}</span>
                </div>
                <div>
                  <h3 className="text-[22px] font-medium tracking-[-0.02em]">{item.title}</h3>
                  <p className="mt-3 max-w-[34ch] text-[15px] leading-snug text-[var(--muted)]">{item.desc}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* 05 End-of-Page Offer Card (Orange + Black + White) */}
      <section className="border-t border-[var(--line)] px-4 pb-16 pt-16 md:px-8">
        <div className="mx-auto max-w-[1360px]">
          <div className="mb-6 flex items-center gap-3">
            <span className="eyebrow tnum">05</span>
            <span className="eyebrow">Active Store Offers</span>
          </div>

          <div className="grid gap-px border border-[#0b0b0b] bg-[#0b0b0b] md:grid-cols-2">
            {/* Black + White Card: BREW15 */}
            <div className="flex flex-col justify-between gap-10 bg-[#0b0b0b] p-8 text-[#ffffff] sm:p-10">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#ff5b14]">01 · COUPON OFFER</span>
                <span className="border border-white/25 px-2.5 py-1 text-[11px] font-semibold tracking-[0.12em]">BREW15</span>
              </div>
              <div>
                <h3 className="text-[clamp(1.75rem,3vw,2.6rem)] leading-[1.04] font-semibold tracking-[-0.025em]">
                  Flat 15% Off orders above ₹499.
                </h3>
                <p className="mt-3 max-w-[40ch] text-[15px] text-white/75">
                  Apply code <strong>BREW15</strong> in your cart to save 15% instantly—paired with free prepaid shipping across India.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={copyCode}
                  className="flex h-11 items-center gap-2 rounded-full border border-white/30 px-5 text-[13px] font-medium text-white hover:border-white"
                >
                  {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  <span>{copied ? "Copied BREW15" : "Copy BREW15"}</span>
                </button>
                <button
                  type="button"
                  onClick={onOrderCoffee}
                  className="flex h-11 items-center gap-2 rounded-full bg-white px-6 text-[13px] font-semibold text-[#0b0b0b] hover:opacity-90"
                >
                  <span>Shop Shelf</span>
                  <ArrowRight className="size-3.5" />
                </button>
              </div>
            </div>

            {/* Signal Orange + White + Black Card: Buy 1 Get 1 Free */}
            <div className="flex flex-col justify-between gap-10 bg-[#ff5b14] p-8 text-[#0b0b0b] sm:p-10">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white">02 · AUTOMATIC BONUS</span>
                <span className="bg-[#0b0b0b] px-2.5 py-1 text-[11px] font-semibold tracking-[0.12em] text-white">ABOVE ₹1,099</span>
              </div>
              <div>
                <h3 className="text-[clamp(1.75rem,3vw,2.6rem)] leading-[1.04] font-semibold tracking-[-0.025em] text-white">
                  Buy 1 Get 1 Free above ₹1,099.
                </h3>
                <p className="mt-3 max-w-[40ch] text-[15px] font-medium text-[#0b0b0b]/85">
                  Cross ₹1,099 in your cart and unlock a <strong>free bonus Daily Brew pack (₹0)</strong> automatically at checkout—no code needed.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onOrderCoffee}
                  className="flex h-11 items-center gap-2 rounded-full bg-[#0b0b0b] px-6 text-[13px] font-semibold text-white hover:opacity-90"
                >
                  <span>Order &amp; Unlock BOGO</span>
                  <ArrowRight className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onOpenCart}
                  className="flex h-11 items-center rounded-full border border-[#0b0b0b]/35 bg-white/95 px-5 text-[13px] font-semibold text-[#0b0b0b] hover:bg-white"
                >
                  View Cart
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer
        cartCount={cartCount}
        onOrderCoffee={onOrderCoffee}
        onOpenCart={onOpenCart}
        onOpenDashboard={onOpenDashboard}
      />
    </div>
  );
}
