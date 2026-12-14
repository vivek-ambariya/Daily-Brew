import { ArrowUpRight } from "lucide-react";

export interface FooterProps {
  cartCount?: number;
  onOrderCoffee?: () => void;
  onOpenCart?: () => void;
  onOpenDashboard?: () => void;
}

type FooterLink = {
  label: string;
  count?: string | number;
  href?: string;
  onClick?: () => void;
};

function FooterRollItem({ label, count, href, onClick }: FooterLink) {
  const inner = (
    <span className="group inline-flex items-center gap-2 text-[14px] text-[var(--muted)] transition-colors duration-300 hover:text-[var(--fg)]">
      <span className="roll">
        <span>{label}</span>
        <span aria-hidden="true" className="font-medium text-[var(--fg)]">
          {label}
        </span>
      </span>
      {count !== undefined && (
        <span className="tnum text-[11px] text-[var(--faint)] transition-colors duration-300 group-hover:text-[var(--orange)]">
          {count}
        </span>
      )}
      {href && (
        <ArrowUpRight className="size-3 opacity-0 -translate-x-1 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-hover:text-[var(--orange)]" />
      )}
    </span>
  );

  if (href) {
    return (
      <a href={href} className="inline-block py-0.5">
        {inner}
      </a>
    );
  }

  if (onClick) {
    return (
      <button type="button" onClick={onClick} className="inline-block cursor-pointer py-0.5 text-left">
        {inner}
      </button>
    );
  }

  return <span className="inline-block py-0.5">{inner}</span>;
}

export function Footer({
  cartCount = 0,
  onOrderCoffee,
  onOpenCart,
  onOpenDashboard,
}: FooterProps) {
  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const columns: { heading: string; links: FooterLink[] }[] = [
    {
      heading: "EXPLORE",
      links: [
        { label: "Story Since 2000", href: "#about-us" },
        { label: "Brewing Heritage", href: "#about-us" },
        { label: "Live Pour Lab", onClick: scrollToTop },
        { label: "Brew15 Offer", onClick: onOpenCart },
        { label: "BOGO Above ₹1,099", onClick: onOrderCoffee },
      ],
    },
    {
      heading: "COFFEE SHELF",
      links: [
        { label: "Full 8-Item Shelf", count: 8, onClick: onOrderCoffee },
        { label: "Classic Cold Brew", count: "₹540", onClick: onOrderCoffee },
        { label: "Hazelnut Cold Brew", count: "₹590", onClick: onOrderCoffee },
        { label: "Chikmagalur Beans", count: "₹399", onClick: onOrderCoffee },
        { label: "Freeze-Dried Instant", count: "₹249", onClick: onOrderCoffee },
      ],
    },
    {
      heading: "SUPPORT & OPS",
      links: [
        { label: "Team Ops Console", onClick: onOpenDashboard },
        { label: "Where Is My Order", onClick: onOpenDashboard },
        { label: "Cart & Checkout", count: cartCount, onClick: onOpenCart },
        { label: "Razorpay Online", onClick: onOpenCart },
        { label: "Cash On Delivery", count: "+₹40", onClick: onOpenCart },
      ],
    },
    {
      heading: "CONTACT",
      links: [
        { label: "support@dailybrew.in", href: "mailto:support@dailybrew.in" },
        { label: "orders@dailybrew.in", href: "mailto:orders@dailybrew.in" },
        { label: "+91 80 4123 9800", href: "tel:+918041239800" },
        { label: "+91 98765 00010", href: "tel:+919876500010" },
        { label: "Chikmagalur, KA", href: "#about-us" },
      ],
    },
  ];

  return (
    <footer className="border-t border-[var(--line)] bg-[var(--bg)] text-[var(--fg)]">
      <div className="mx-auto max-w-[1360px] px-4 pt-16 pb-10 md:px-8 md:pt-20">
        {/* 4-Column Minimal Editorial Navigation */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-4">
          {columns.map((col) => (
            <div key={col.heading}>
              <h3 className="eyebrow mb-5">{col.heading}</h3>
              <ul className="space-y-2.5">
                {col.links.map((item) => (
                  <li key={item.label}>
                    <FooterRollItem {...item} />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Short Editorial Rule + Guarantee Note */}
        <div className="mt-14 max-w-[44ch] border-t border-[var(--line)] pt-5">
          <p className="text-[13px] leading-relaxed text-[var(--muted)] transition-colors duration-300 hover:text-[var(--fg)]">
            Single-origin Chikmagalur Arabica roasted &amp; steeped daily with zero added sugar. Orders dispatch
            within 1–2 business days with live cold-chain support.
          </p>
        </div>

        {/* Horizontal Mono Spec Strip */}
        <div className="tnum mt-5 flex flex-wrap gap-x-8 gap-y-2 text-[11px] font-medium uppercase tracking-[0.11em] text-[var(--muted)]">
          <span className="transition-colors duration-300 hover:text-[var(--fg)]">
            2–6°C COLD CHAIN PRESERVED
          </span>
          <span className="transition-colors duration-300 hover:text-[var(--fg)]">
            15% OFF VIA BREW15 ABOVE ₹499
          </span>
          <span className="transition-colors duration-300 hover:text-[var(--fg)]">
            RAZORPAY &amp; COD SUPPORTED
          </span>
        </div>

        {/* Massive Oversized Brand Wordmark */}
        <div className="mt-12 border-t border-[var(--line)] pt-8 md:mt-14 md:pt-10">
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Daily Brew — scroll to top"
            className="group block w-full cursor-pointer text-left"
          >
            <div className="text-[clamp(3rem,12.2vw,10.5rem)] leading-[0.88] font-medium tracking-[-0.045em] uppercase text-[var(--fg)] transition-colors duration-500 group-hover:text-[var(--orange)]">
              DAILY BREW
            </div>
          </button>

          {/* Bottom Legal & Back-to-Top Row */}
          <div className="tnum mt-6 flex flex-wrap items-center justify-between gap-4 text-[11px] uppercase tracking-[0.12em] text-[var(--faint)]">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
              <span className="transition-colors hover:text-[var(--fg)]">© 2026 DAILY BREW</span>
              <span className="transition-colors hover:text-[var(--fg)]">EST. 2000</span>
              <span className="transition-colors hover:text-[var(--fg)]">
                CHIKMAGALUR ESTATE · INDIA
              </span>
            </div>

            <button
              type="button"
              onClick={scrollToTop}
              className="roll cursor-pointer text-[11px] font-medium uppercase tracking-[0.12em] text-[var(--muted)] hover:text-[var(--fg)]"
            >
              <span>BACK TO TOP ↑</span>
              <span aria-hidden="true" className="text-[var(--orange)]">
                BACK TO TOP ↑
              </span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
