"use client";

import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { AnimatePresence, LayoutGroup, animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { ArrowLeft, Banknote, ChevronDown, CreditCard, Minus, Plus, ShoppingBag, Star, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Kind = "iced-cup" | "takeaway-cup" | "ceramic-mug" | "tumbler" | "bean-pouch" | "instant-jar";

export type Product = {
  id: string;
  kind: Kind;
  name: string;
  short: string;
  sub?: string;
  category: string;
  color: string;
  cap: string;
  label: string;
  ink: string;
  glass?: boolean;
  liquid?: string;
  price: number;
  compareAt?: number;
  sizes: string[];
  rating: number;
  reviews: number;
  tagline: string;
  description: string;
  benefits: string[];
  ingredients: string;
  howTo: string;
};

export type CartItem = {
  key: string;
  product: Product;
  size: string;
  unitPrice: number;
  qty: number;
};

export const DAILY_BREW_PRODUCTS: Product[] = [
  {
    id: "classic-cold-brew", kind: "iced-cup", name: "Classic Cold Brew (6-Pack)", short: "Classic Brew", sub: "16h Steeped Arabica", category: "Cold Brew",
    color: "#3b2314", cap: "#1c1714", label: "#f6f0e6", ink: "#1b1410", glass: true, liquid: "#2c170b", price: 540, compareAt: 600, sizes: ["200 ml × 6", "200 ml × 12"], rating: 4.9, reviews: 3284,
    tagline: "Smooth, chocolatey 16-hour Chikmagalur cold brew.",
    description: "Steeped cold for 16 hours using 100% single-origin Chikmagalur Arabica beans. Zero added sugar, zero preservatives, and ~150 mg natural caffeine per serving.",
    benefits: ["100% Chikmagalur Arabica", "Zero added sugar or preservatives", "Vegan & gluten-free"],
    ingredients: "Filtered Water, 100% Roasted Arabica Coffee Beans (Chikmagalur, Karnataka).",
    howTo: "Serve chilled over ice. Keep refrigerated at 2–6°C and finish within 7 days of opening.",
  },
  {
    id: "hazelnut-cold-brew", kind: "iced-cup", name: "Hazelnut Cold Brew (6-Pack)", short: "Hazelnut Brew", sub: "Medium-Dark Roast", category: "Cold Brew",
    color: "#6b4122", cap: "#231a15", label: "#f5ede0", ink: "#24170f", glass: true, liquid: "#532e14", price: 590, compareAt: 660, sizes: ["200 ml × 6", "200 ml × 12"], rating: 4.8, reviews: 2150,
    tagline: "Toasted natural hazelnut folded into cold-steeped Arabica.",
    description: "Our signature cold brew blended with natural toasted hazelnut extract for a nutty, velvety finish without syrupy sweetness.",
    benefits: ["Natural hazelnut extract", "No artificial flavours", "150 mg caffeine per serving"],
    ingredients: "Filtered Water, 100% Roasted Arabica Coffee, Natural Hazelnut Extract.",
    howTo: "Shake gently and pour over ice or splash in oat milk. Refrigerate at 2–6°C.",
  },
  {
    id: "vanilla-concentrate", kind: "tumbler", name: "Cold Brew Concentrate", short: "Concentrate", sub: "1:3 Dilution", category: "Cold Brew",
    color: "#432818", cap: "#141414", label: "#f3ebe0", ink: "#24170f", price: 499, sizes: ["500 ml", "1000 ml"], rating: 4.8, reviews: 1608,
    tagline: "12 cafés' worth of cold brew in one concentrate.",
    description: "Triple-strength cold brew concentrate—mix 1 part concentrate with 3 parts cold water or milk.",
    benefits: ["Makes 12+ iced coffees", "Zero sugar", "Refrigerates up to 14 days"],
    ingredients: "Filtered Water, Extra-Bold Arabica Coffee Roast.",
    howTo: "Pour 50 ml concentrate over ice and top with 150 ml water or milk.",
  },
  {
    id: "nitro-brew", kind: "iced-cup", name: "Cascara Sparkling Brew", short: "Sparkling Brew", sub: "Citrus Coffee Soda", category: "Cold Brew",
    color: "#c87f47", cap: "#1f1814", label: "#f9f4ed", ink: "#1f1814", glass: true, liquid: "#9e4d1c", price: 480, sizes: ["200 ml × 4", "200 ml × 8"], rating: 4.7, reviews: 611,
    tagline: "Crisp coffee-cherry fizz with Valencia orange.",
    description: "Sun-dried cascara tea infused with light-roast cold brew and sparkling water for afternoon refreshment.",
    benefits: ["Refreshing citrus finish", "Light 80 mg caffeine", "Low calorie"],
    ingredients: "Carbonated Water, Cascara Infusion, Cold Brew Coffee, Natural Orange Extract.",
    howTo: "Serve ice-cold straight from the fridge.",
  },
  {
    id: "chikmagalur-beans", kind: "bean-pouch", name: "Chikmagalur Whole Beans", short: "Arabica Beans", sub: "Whole Bean · 250g", category: "Coffee Beans",
    color: "#221a15", cap: "#14100d", label: "#f2eadf", ink: "#1b1410", price: 399, compareAt: 450, sizes: ["250 g", "500 g"], rating: 4.8, reviews: 1840,
    tagline: "Notes of dark cocoa, jaggery, and toasted almond.",
    description: "Small-batch roasted shade-grown Arabica beans from Chikmagalur. Resealable pouch with one-way freshness valve—use within 4 weeks of opening.",
    benefits: ["100% Single-Origin Arabica", "Roasted fresh weekly", "Resealable valve pouch"],
    ingredients: "100% Single-Origin Whole Roasted Arabica Coffee Beans.",
    howTo: "Grind fresh before brewing. For French Press: 15 g coarse-ground coffee per 250 ml hot water (92–96°C), steep 4 minutes.",
  },
  {
    id: "french-press-roast", kind: "bean-pouch", name: "French Press Coarse Beans", short: "Coarse Roast", sub: "Home Brew · 250g", category: "Coffee Beans",
    color: "#c9b399", cap: "#a88f73", label: "#1c1510", ink: "#fffaf3", price: 379, sizes: ["250 g", "500 g"], rating: 4.8, reviews: 1420,
    tagline: "Specifically ground coarse for effortless 1:8 cold brew or French Press.",
    description: "Zero sediment, clean extraction. Pre-ground coarse so you can steep 1 part coffee with 8 parts cold water in any jar for 12–16 hours.",
    benefits: ["Exact coarse grind for cold brew", "Steeps clean in 12–16 hours", "Zero bitterness"],
    ingredients: "100% Coarse-Ground Chikmagalur Arabica.",
    howTo: "Mix 1 part coffee with 8 parts cold water, steep in fridge 12–16 hours, then strain.",
  },
  {
    id: "instant-classic", kind: "instant-jar", name: "Freeze-Dried Instant Coffee", short: "Instant Classic", sub: "50g Glass Jar · 25 Cups", category: "Instant Coffee",
    color: "#d9cfc2", cap: "#1c1612", label: "#faf6ef", ink: "#1b1410", glass: true, liquid: "#3d2314", price: 249, compareAt: 299, sizes: ["50 g", "100 g"], rating: 4.7, reviews: 5210,
    tagline: "Café-grade crema in 10 seconds, hot or iced.",
    description: "Freeze-dried micro-granules that lock in aroma without bitterness. Makes ~25 cups per 50 g jar with ~60 mg caffeine per cup.",
    benefits: ["~60 mg caffeine per cup", "Dissolves in cold milk or hot water", "Makes ~25 cups per jar"],
    ingredients: "100% Freeze-Dried Arabica Coffee.",
    howTo: "Dissolve 1 teaspoon (2 g) in 150 ml hot water or chilled milk.",
  },
  {
    id: "instant-cardamom", kind: "instant-jar", name: "Cardamom Instant Coffee Pack", short: "Cardamom Instant", sub: "Spiced Jar · 50g", category: "Instant Coffee",
    color: "#d4c3ad", cap: "#3a2519", label: "#ffffff", ink: "#1b1410", glass: true, liquid: "#4e2e1b", price: 279, sizes: ["50 g", "100 g"], rating: 4.6, reviews: 890,
    tagline: "Fragrant green Malabar cardamom fused with freeze-dried Arabica.",
    description: "Aromatic green cardamom blended with smooth freeze-dried Arabica granules for instant spiced hot lattes or iced coffee.",
    benefits: ["Zero added sugar", "Real Malabar cardamom", "Ready in 10 seconds"],
    ingredients: "Freeze-Dried Arabica Coffee, Natural Green Cardamom Extract.",
    howTo: "Stir 1 teaspoon into 150 ml hot milk or cold water over ice.",
  },
];

type RGB = [number, number, number];
const hexRgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixRgb = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const css = (c: RGB, k = 1, a = 1) => `rgba(${[0, 1, 2].map((i) => Math.round(Math.min(255, Math.max(0, c[i] * k)))).join(",")},${a})`;
const WHITE: RGB = [255, 255, 255];
const lum = (c: RGB) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

type Box = { x: number; y: number; w: number; h: number };
type Shape = {
  body: string;
  box: Box;
  print: Box & { paper?: boolean };
  fill?: number;
  straw?: boolean;
  handle?: boolean;
  cap: (id: string, capColor: string) => ReactNode;
};

const SHAPES: Record<Kind, Shape> = {
  "iced-cup": {
    body: "M54 114 H146 L133 276 Q132 286 120 286 H80 Q68 286 67 276 Z",
    box: { x: 54, y: 114, w: 92, h: 172 },
    print: { x: 58, y: 162, w: 84, h: 66, paper: true },
    fill: 132,
    straw: true,
    cap: (id) => (
      <>
        <path d="M112 48 L104 114" stroke="#221c18" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M112 48 L104 114" stroke="#fff" strokeOpacity="0.22" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M52 114 Q52 84 100 84 Q148 84 148 114 Z" fill={`url(#${id}-cap)`} opacity="0.92" />
        <rect x="49" y="109" width="102" height="7" rx="3.5" fill={`url(#${id}-cap)`} />
        <path d="M54 110.5 H146" stroke="#fff" strokeOpacity="0.55" strokeWidth="1" />
      </>
    ),
  },
  "takeaway-cup": {
    body: "M52 122 H148 L134 276 Q133 286 121 286 H79 Q67 286 66 276 Z",
    box: { x: 52, y: 122, w: 96, h: 164 },
    print: { x: 56, y: 160, w: 88, h: 72, paper: true },
    cap: (id) => (
      <>
        <path d="M54 104 H146 L150 116 H50 Z" fill={`url(#${id}-cap)`} />
        <rect x="48" y="114" width="104" height="10" rx="4" fill={`url(#${id}-cap)`} />
        <path d="M62 104 L68 96 H90 L94 104" fill={`url(#${id}-cap)`} />
        <path d="M52 115.5 H148" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
      </>
    ),
  },
  "ceramic-mug": {
    body: "M44 166 H144 V262 Q144 286 120 286 H68 Q44 286 44 262 Z",
    box: { x: 44, y: 166, w: 100, h: 120 },
    print: { x: 46, y: 192, w: 96, h: 64 },
    handle: true,
    cap: (id, capColor) => (
      <>
        <path
          d="M143 186 H158 Q174 186 174 216 Q174 246 158 246 H143"
          fill="none"
          stroke={`url(#${id}-body)`}
          strokeWidth="12"
          strokeLinecap="round"
        />
        <ellipse cx="94" cy="166" rx="50" ry="9" fill="#fff" fillOpacity="0.35" stroke="#000" strokeOpacity="0.12" />
        <ellipse cx="94" cy="167" rx="44" ry="6.5" fill={capColor} />
      </>
    ),
  },
  tumbler: {
    body: "M56 108 H144 L137 274 Q136 286 123 286 H77 Q64 286 63 274 Z",
    box: { x: 56, y: 108, w: 88, h: 178 },
    print: { x: 58, y: 156, w: 84, h: 72, paper: true },
    cap: (id) => (
      <>
        <rect x="54" y="88" width="92" height="22" rx="6" fill={`url(#${id}-cap)`} />
        <rect x="66" y="82" width="18" height="6" rx="2" fill="#333" />
        <path d="M56 90 H144" stroke="#fff" strokeOpacity="0.45" strokeWidth="1.2" />
      </>
    ),
  },
  "bean-pouch": {
    // Stand-up coffee bean gusset pouch standing on y = 286
    body: "M48 64 H152 L160 264 Q160 286 144 286 H56 Q40 286 40 264 Z",
    box: { x: 40, y: 64, w: 120, h: 222 },
    print: { x: 54, y: 132, w: 92, h: 102, paper: true },
    cap: (id) => (
      <>
        {/* Top crimp seal + zipper line + degassing valve */}
        <rect x="47" y="48" width="106" height="20" rx="2" fill={`url(#${id}-cap)`} />
        <line x1="48" y1="68" x2="152" y2="68" stroke="#fff" strokeOpacity="0.35" strokeWidth="1" />
        <line x1="50" y1="80" x2="150" y2="80" stroke="#000" strokeOpacity="0.22" strokeWidth="1.2" strokeDasharray="3 2" />
        {/* Tear notches */}
        <polygon points="47,58 53,61 47,64" fill="#000" fillOpacity="0.35" />
        <polygon points="153,58 147,61 153,64" fill="#000" fillOpacity="0.35" />
        {/* One-way coffee degassing valve */}
        <circle cx="100" cy="102" r="7" fill="#18120e" fillOpacity="0.45" stroke="#fff" strokeOpacity="0.25" strokeWidth="0.8" />
        <circle cx="100" cy="102" r="2.2" fill="#fff" fillOpacity="0.35" />
      </>
    ),
  },
  "instant-jar": {
    // Wide-mouth instant coffee glass jar standing on y = 286
    body: "M46 142 Q46 124 66 120 L134 120 Q154 124 154 142 L154 270 Q154 286 138 286 H62 Q46 286 46 270 Z",
    box: { x: 46, y: 120, w: 108, h: 166 },
    print: { x: 48, y: 168, w: 104, h: 74, paper: true },
    fill: 146,
    cap: (id) => (
      <>
        {/* Neck & ribbed screw lid */}
        <rect x="54" y="84" width="92" height="36" rx="6" fill={`url(#${id}-cap)`} />
        {Array.from({ length: 28 }, (_, i) => (
          <line key={i} x1={57 + i * 3.1} y1="87" x2={57 + i * 3.1} y2="117" stroke="#000" strokeOpacity={i % 2 ? 0.16 : 0.06} strokeWidth="1" />
        ))}
        <path d="M58 86 H142" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.2" />
        <rect x="52" y="118" width="96" height="4" fill="#000" opacity="0.22" />
      </>
    ),
  },
};

const EXTENT: Record<Kind, { top: number; w: number }> = {
  "iced-cup": { top: 48, w: 102 },
  "takeaway-cup": { top: 96, w: 104 },
  "ceramic-mug": { top: 158, w: 136 },
  tumbler: { top: 82, w: 92 },
  "bean-pouch": { top: 48, w: 120 },
  "instant-jar": { top: 84, w: 108 },
};
const pageZoom = (k: Kind) => Math.min(2.0, 252 / (290 - EXTENT[k].top), 190 / EXTENT[k].w);

function ProductArt({ p, spin, className }: { p: Product; spin?: MotionValue<number>; className?: string }) {
  const id = "ps" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const s = SHAPES[p.kind];
  const c = hexRgb(p.color);
  const k = hexRgb(p.cap);
  const lab = hexRgb(p.label);
  const a = p.glass ? (lum(c) > 200 ? 0.28 : 0.84) : 1;
  const liq = hexRgb(p.liquid ?? p.color);
  const { print: P, box: B } = s;
  const period = P.w * 2.6;
  const fallback = useMotionValue(0);
  const x = useTransform(spin ?? fallback, (v) => -((((v * period) % period) + period) % period));
  const nameSize = Math.min(10.5, P.w * 0.12, (P.w * 1.12) / p.short.length);
  const subSize = Math.min(6.8, P.w * 0.075, (P.w * 1.25) / (p.sub ?? "").length);
  const cx = B.x + B.w / 2;

  const printArt = (dx: number) => (
    <g transform={`translate(${dx} 0)`}>
      {P.paper && <rect x={P.x} y={P.y} width={P.w} height={P.h} rx="2" fill={css(lab)} />}
      <text x={P.x + P.w / 2} y={P.y + P.h * 0.24} fill={p.ink} fontSize={Math.min(5.5, P.w * 0.065)} fontWeight="700" letterSpacing={Math.min(1.4, P.w * 0.018)} textAnchor="middle">DAILY BREW</text>
      <text x={P.x + P.w / 2} y={P.y + P.h * 0.52} fill={p.ink} fontSize={nameSize} fontWeight="600" letterSpacing="-0.15" textAnchor="middle">{p.short}</text>
      {p.sub && <text x={P.x + P.w / 2} y={P.y + P.h * 0.72} fill={p.ink} fontSize={subSize} opacity="0.78" textAnchor="middle">{p.sub}</text>}
    </g>
  );

  return (
    <svg viewBox="0 0 200 300" className={className} aria-hidden overflow="visible">
      <defs>
        <linearGradient id={`${id}-body`} x1="0" x2="1">
          <stop offset="0" stopColor={css(c, 0.48, a)} />
          <stop offset="0.12" stopColor={css(c, 0.92, a)} />
          <stop offset="0.2" stopColor={css(mixRgb(c, WHITE, 0.18), 1, a)} />
          <stop offset="0.58" stopColor={css(c, 0.94, a)} />
          <stop offset="0.9" stopColor={css(c, 0.62, a)} />
          <stop offset="1" stopColor={css(c, 0.5, a)} />
        </linearGradient>
        <linearGradient id={`${id}-cap`} x1="0" x2="1">
          <stop offset="0" stopColor={css(k, 0.45)} />
          <stop offset="0.25" stopColor={css(mixRgb(k, WHITE, 0.45))} />
          <stop offset="0.65" stopColor={css(k, 0.88)} />
          <stop offset="1" stopColor={css(k, 0.42)} />
        </linearGradient>
        <linearGradient id={`${id}-shade`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.14" />
          <stop offset="1" stopColor="#000" stopOpacity="0.22" />
        </linearGradient>
        <linearGradient id={`${id}-wrap`} x1="0" x2="1">
          <stop offset="0" stopColor={css(c, 0.42)} stopOpacity="1" />
          <stop offset="0.14" stopColor={css(c, 0.42)} stopOpacity="0" />
          <stop offset="0.86" stopColor={css(c, 0.42)} stopOpacity="0" />
          <stop offset="1" stopColor={css(c, 0.42)} stopOpacity="1" />
        </linearGradient>
        <linearGradient id={`${id}-liquid`} x1="0" x2="1">
          <stop offset="0" stopColor={css(liq, 0.72)} />
          <stop offset="0.5" stopColor={css(liq, 1)} />
          <stop offset="1" stopColor={css(liq, 0.72)} />
        </linearGradient>
        <clipPath id={`${id}-clip`}><path d={s.body} /></clipPath>
        <radialGradient id={`${id}-floor`}>
          <stop offset="0" stopColor="#000" stopOpacity="0.28" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx={cx} cy="287" rx={B.w * 0.65} ry="6" fill={`url(#${id}-floor)`} />
      <ellipse cx={cx} cy="286.3" rx={B.w * 0.44} ry="1.4" fill="#000" opacity="0.35" />
      {s.handle && s.cap(id, p.cap)}
      <path d={s.body} fill={`url(#${id}-body)`} />
      <g clipPath={`url(#${id}-clip)`}>
        {p.glass && s.fill !== undefined && (
          <>
            <rect x={B.x + 2} y={s.fill} width={B.w - 4} height={286 - s.fill - 4} fill={`url(#${id}-liquid)`} opacity="0.88" />
            <rect x={B.x + 2} y={s.fill} width={B.w - 4} height="2" fill="#fff" opacity="0.45" />
            {p.kind === "iced-cup" && (
              <>
                <rect x={B.x + 18} y={s.fill + 6} width="18" height="16" rx="3" transform={`rotate(-12 ${B.x + 27} ${s.fill + 14})`} fill="#fff" fillOpacity="0.24" stroke="#fff" strokeOpacity="0.32" strokeWidth="0.7" />
                <rect x={B.x + 48} y={s.fill + 10} width="16" height="15" rx="3" transform={`rotate(16 ${B.x + 56} ${s.fill + 17})`} fill="#fff" fillOpacity="0.2" stroke="#fff" strokeOpacity="0.28" strokeWidth="0.7" />
              </>
            )}
            {p.kind === "instant-jar" && (
              <g fill="#1c0e06" fillOpacity="0.35">
                <circle cx={B.x + 22} cy={s.fill + 14} r="3.5" />
                <circle cx={B.x + 38} cy={s.fill + 8} r="2.8" />
                <circle cx={B.x + 68} cy={s.fill + 12} r="3.2" />
                <circle cx={B.x + 84} cy={s.fill + 18} r="2.6" />
              </g>
            )}
            {s.straw && <rect x="102" y={B.y} width="5" height={272 - B.y} fill="#1e1814" opacity="0.4" transform="rotate(4 104 180)" />}
          </>
        )}
        <motion.g style={{ x }}>
          {printArt(0)}
          {printArt(period)}
        </motion.g>
        <rect x={B.x} y={P.y - 2} width={B.w} height={P.h + 4} fill={`url(#${id}-wrap)`} opacity="0.5" />
        <rect x={B.x} y={B.y} width={B.w} height={B.h} fill={`url(#${id}-shade)`} />
        <rect x={B.x + B.w * 0.1} y={B.y + 6} width={B.w * 0.032} height={B.h - 14} rx="1.5" fill="#fff" opacity="0.65" />
      </g>
      <path d={s.body} fill="none" stroke={css(c, 0.45, 0.45)} strokeWidth="0.7" />
      {!s.handle && s.cap(id, p.cap)}
    </svg>
  );
}

const SPRING = { type: "spring" as const, bounce: 0, duration: 0.55 };

export function CoffeeProductShelf({
  products = DAILY_BREW_PRODUCTS,
  currency = "₹",
  className,
  onBackToDashboard,
  onCloseInitialCart,
  backHomeLabel = "Home",
  initialCartOpen = false,
  cart: externalCart,
  setCart: setExternalCart,
}: {
  products?: Product[];
  currency?: string;
  className?: string;
  onBackToDashboard?: () => void;
  onCloseInitialCart?: () => void;
  backHomeLabel?: string;
  initialCartOpen?: boolean;
  cart?: CartItem[];
  setCart?: React.Dispatch<React.SetStateAction<CartItem[]>>;
}) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [cartOpen, setCartOpen] = useState(initialCartOpen);
  const [internalCart, setInternalCart] = useState<CartItem[]>([]);
  const cart = externalCart ?? internalCart;
  const setCart = setExternalCart ?? setInternalCart;
  const rows = [products.slice(0, 4), products.slice(4, 8)];
  const open = products.find((p) => p.id === openId) ?? null;

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (cartOpen) setCartOpen(false);
      else if (openId) setOpenId(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openId, cartOpen]);

  const addToCart = (product: Product, size: string, unitPrice: number, qty: number) => {
    const key = `${product.id}::${size}`;
    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + qty };
        return next;
      }
      return [...prev, { key, product, size, unitPrice, qty }];
    });
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0),
    );
  };

  const removeCartItem = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const handleTopLeftBack = () => {
    if (cartOpen) {
      if (onCloseInitialCart) onCloseInitialCart();
      else setCartOpen(false);
    } else if (openId) setOpenId(null);
    else if (onBackToDashboard) onBackToDashboard();
  };

  const backLabel = cartOpen ? "Back" : openId ? "Shelf" : backHomeLabel;

  return (
    <div className={cn("min-h-dvh w-full bg-[var(--bg)] text-[var(--fg)]", className)}>
      {/* Sticky Translucent Header */}
      <header className="sticky top-0 z-50 border-b border-[var(--line)] bg-[var(--bg)]/85 backdrop-blur-md transition-colors duration-[600ms]">
        <div className="mx-auto flex h-16 max-w-[1360px] items-center justify-between px-4 md:h-[72px] md:px-8">
          <div className="flex items-center gap-4">
            {(cartOpen || openId || onBackToDashboard) && (
              <button
                type="button"
                onClick={handleTopLeftBack}
                className="flex h-9 items-center gap-2 rounded-full border border-[var(--line)] px-4 text-[13px] font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)]"
              >
                <ArrowLeft className="size-3.5" />
                <span>{backLabel}</span>
              </button>
            )}
            <span className="hidden text-[13px] font-semibold tracking-[0.14em] uppercase sm:inline">
              Daily Brew · Shelf
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex h-9 items-center gap-2 rounded-full bg-[var(--fg)] px-4 text-[13px] font-medium text-[var(--bg)] transition-opacity hover:opacity-85"
            >
              <ShoppingBag className="size-3.5" />
              <span className="tnum">Cart ({totalItems})</span>
            </button>
          </div>
        </div>
      </header>

      <LayoutGroup>
        <main className="mx-auto w-full max-w-[1360px] px-4 py-12 md:px-8 md:py-16">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--line)] pb-6">
            <div>
              <div className="mb-3 flex items-center gap-3">
                <span className="eyebrow tnum">01</span>
                <span className="eyebrow">Order Shelf · 8 Small-Batch Brews</span>
              </div>
              <h1 className="display-sm">Select a cup to inspect, spin &amp; order.</h1>
            </div>
            <span className="eyebrow tnum">FREE PREPAID SHIPPING · ₹40 COD</span>
          </div>

          <div className="space-y-12">
            {rows.map((row, r) => (
              <section key={r}>
                <div className="mb-3 flex items-center gap-3">
                  <span className="eyebrow tnum">{r === 0 ? "01" : "02"}</span>
                  <span className="eyebrow">{r === 0 ? "Cold Brew Packs" : "Coffee Beans & Instant Coffee Packs"}</span>
                </div>
                <div className="grid gap-px border border-[var(--line)] bg-[var(--line)] sm:grid-cols-2 lg:grid-cols-4">
                  {row.map((p, idx) => {
                    const num = String(r * 4 + idx + 1).padStart(2, "0");
                    return (
                      <article
                        key={p.id}
                        className="flex flex-col justify-between bg-[var(--bg)] p-6 transition-colors duration-500 hover:bg-[var(--panel)]"
                      >
                        <div className="flex items-start justify-between">
                          <span className="eyebrow tnum">{num}</span>
                          <span className="eyebrow !text-[var(--fg)]">{p.category}</span>
                        </div>

                        <div className="my-4 flex flex-col items-center">
                          {openId === p.id ? (
                            <div className="aspect-[2/3] w-full max-w-[140px]" />
                          ) : (
                            <motion.button
                              layoutId={`product-${p.id}`}
                              type="button"
                              onClick={() => setOpenId(p.id)}
                              transition={SPRING}
                              className="relative aspect-[2/3] w-full max-w-[140px] cursor-pointer outline-none"
                            >
                              <ProductArt p={p} className="size-full" />
                            </motion.button>
                          )}
                          {/* Subtle 1px shelf horizon */}
                          <div className="mt-1 h-px w-full bg-[var(--line)]" />
                        </div>

                        <div className="flex items-end justify-between gap-2">
                          <div>
                            <h3 className="text-[18px] font-medium tracking-[-0.02em]">{p.short}</h3>
                            <p className="text-[13px] text-[var(--muted)]">{p.sub}</p>
                          </div>
                          <div className="tnum text-[16px] font-medium">{currency}{p.price}</div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </main>

        <AnimatePresence>
          {open && !cartOpen && (
            <ProductPage
              key={open.id}
              p={open}
              currency={currency}
              onAdd={addToCart}
              onGoToCart={() => setCartOpen(true)}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {cartOpen && (
            <CartCheckoutPage
              cart={cart}
              currency={currency}
              onUpdateQty={updateCartQty}
              onRemove={removeCartItem}
              onClearCart={() => setCart([])}
              onContinue={() => setCartOpen(false)}
            />
          )}
        </AnimatePresence>
      </LayoutGroup>
    </div>
  );
}

function ProductPage({
  p,
  currency,
  onAdd,
  onGoToCart,
}: {
  p: Product;
  currency: string;
  onAdd: (product: Product, size: string, unitPrice: number, qty: number) => void;
  onGoToCart: () => void;
}) {
  const reduce = useReducedMotion();
  const spin = useMotionValue(0);
  const [size, setSize] = useState(p.sizes[0]);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);
  const [section, setSection] = useState<string | null>("Details");
  const drag = useRef<{ x: number; v: number; samples: { x: number; t: number }[] } | null>(null);
  const addedTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (addedTimer.current !== null) window.clearTimeout(addedTimer.current);
    };
  }, []);

  useEffect(() => {
    if (reduce) return;
    const c = animate(spin, 1, { duration: 1.1, ease: [0.25, 0.1, 0.25, 1], delay: 0.1 });
    return () => c.stop();
  }, [spin, reduce]);

  const unitPrice = Math.round(p.price * (p.sizes.indexOf(size) > 0 ? 1.85 : 1));
  const add = () => {
    onAdd(p, size, unitPrice, qty);
    setAdded(true);
    if (addedTimer.current !== null) window.clearTimeout(addedTimer.current);
    addedTimer.current = window.setTimeout(() => setAdded(false), 1800);
  };

  const onDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    spin.stop();
    drag.current = { x: e.clientX, v: spin.get(), samples: [{ x: e.clientX, t: e.timeStamp }] };
  };
  const onMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    spin.set(d.v - (e.clientX - d.x) / 380);
    d.samples.push({ x: e.clientX, t: e.timeStamp });
    if (d.samples.length > 5) d.samples.shift();
  };
  const onUp = () => {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const first = d.samples[0];
    const last = d.samples[d.samples.length - 1];
    const vx = last.t > first.t ? ((last.x - first.x) / (last.t - first.t)) * 1000 : 0;
    const velocity = -vx / 380;
    const projected = spin.get() + ((velocity / 1000) * 0.998) / (1 - 0.998);
    animate(spin, Math.round(projected), { type: "spring", bounce: 0, duration: 0.9, velocity });
  };

  const sections: [string, ReactNode][] = [
    ["Details", <ul key="d" className="list-disc space-y-1 pl-5">{p.benefits.map((b) => <li key={b}>{b}</li>)}</ul>],
    ["Ingredients", <p key="i">{p.ingredients}</p>],
    ["How to serve", <p key="h">{p.howTo}</p>],
  ];

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={p.name} className="fixed inset-0 top-16 z-30 overflow-y-auto bg-[var(--bg)] md:top-[72px]">
      <div className="mx-auto grid min-h-full max-w-[1200px] grid-cols-1 items-center gap-6 px-4 py-8 pb-24 sm:gap-8 sm:py-12 md:grid-cols-[1fr_1fr] md:gap-14 md:px-8">
        <div className="flex flex-col items-center justify-center border border-[var(--line)] bg-[var(--panel)] p-5 sm:p-8 md:h-[72vh]">
          <motion.div
            layoutId={`product-${p.id}`}
            transition={SPRING}
            className="relative z-10 aspect-[2/3] h-[34vh] cursor-grab touch-none select-none active:cursor-grabbing sm:h-[40vh] md:h-[54vh]"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
          >
            <motion.div className="pointer-events-none size-full" style={{ transformOrigin: "50% 96.7%" }} initial={{ scale: 1 }} animate={{ scale: pageZoom(p.kind) }} exit={{ scale: 1 }} transition={SPRING}>
              <ProductArt p={p} spin={spin} className="size-full" />
            </motion.div>
          </motion.div>
          <span className="eyebrow mt-6">Drag item to rotate 360°</span>
        </div>

        <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} transition={SPRING}>
          <div className="eyebrow">{p.category}</div>
          <h2 className="display-sm mt-2">{p.name}</h2>
          <p className="body-copy mt-2">{p.tagline}</p>
          <div className="mt-3 flex items-center gap-2 text-[13px] text-[var(--muted)]">
            <span className="flex text-[var(--fg)]">
              {[0, 1, 2, 3, 4].map((i) => <Star key={i} className="size-3.5" fill={i < Math.round(p.rating) ? "currentColor" : "transparent"} />)}
            </span>
            <span className="tnum">{p.rating.toFixed(1)} · {p.reviews.toLocaleString()} ratings</span>
          </div>

          <div className="tnum mt-6 flex items-baseline gap-3">
            <span className="text-[28px] font-semibold">{currency}{unitPrice}</span>
            {p.compareAt && <span className="text-[17px] text-[var(--faint)] line-through">{currency}{Math.round(p.compareAt * (unitPrice / p.price))}</span>}
          </div>
          <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-[var(--muted)]">{p.description}</p>

          <fieldset className="mt-7">
            <legend className="eyebrow mb-3">01 · Pack / Size</legend>
            <div className="grid grid-cols-2 gap-px border border-[var(--line)] bg-[var(--line)]">
              {p.sizes.map((sz, i) => {
                const on = size === sz;
                return (
                  <label
                    key={sz}
                    className={cn(
                      "flex cursor-pointer items-center justify-between bg-[var(--bg)] px-4 py-3.5 text-[14px] transition-colors",
                      on ? "bg-[var(--panel)] font-semibold ring-1 ring-inset ring-[var(--fg)]" : "hover:bg-[var(--panel)]",
                    )}
                  >
                    <input type="radio" name="size" value={sz} checked={on} onChange={() => setSize(sz)} className="sr-only" />
                    <span>{sz}</span>
                    <span className="tnum text-[var(--muted)]">{currency}{Math.round(p.price * (i > 0 ? 1.85 : 1))}</span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-7 flex flex-wrap items-center gap-2.5 sm:gap-3">
            <div className="flex h-12 items-center border border-[var(--line)] bg-[var(--panel)]">
              <button type="button" onClick={() => setQty((q) => Math.max(1, q - 1))} className="grid h-full w-10 place-items-center sm:w-11" disabled={qty === 1}><Minus className="size-4" /></button>
              <span className="tnum w-7 text-center text-[15px] sm:w-8">{qty}</span>
              <button type="button" onClick={() => setQty((q) => Math.min(9, q + 1))} className="grid h-full w-10 place-items-center sm:w-11"><Plus className="size-4" /></button>
            </div>
            <button
              type="button"
              onClick={add}
              className="flex h-12 min-w-[130px] flex-1 items-center justify-center rounded-full bg-[var(--fg)] px-5 text-[14px] font-medium text-[var(--bg)] transition-opacity hover:opacity-85 sm:px-6"
            >
              {added ? "Added to Cart" : "Add to Cart"}
            </button>
            <button
              type="button"
              onClick={() => { add(); onGoToCart(); }}
              className="flex h-12 w-full items-center justify-center rounded-full border border-[var(--line)] px-6 text-[14px] font-medium text-[var(--fg)] transition-colors hover:border-[var(--fg)] sm:w-auto"
            >
              Buy Now
            </button>
          </div>

          <div className="mt-8 border-t border-[var(--line)]">
            {sections.map(([title, body]) => {
              const isOpen = section === title;
              return (
                <div key={title} className="border-b border-[var(--line)]">
                  <button type="button" onClick={() => setSection(isOpen ? null : title)} className="flex w-full items-center justify-between py-4 text-left text-[15px] font-medium">
                    {title}
                    <ChevronDown className={cn("size-4 text-[var(--muted)] transition-transform duration-300", isOpen && "rotate-180")} />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} className="overflow-hidden">
                        <div className="pb-5 text-[14px] leading-relaxed text-[var(--muted)]">{body}</div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

type RazorpaySuccessResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

type RazorpayInstance = {
  open: () => void;
  on: (event: string, handler: (resp: { error?: { description?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpayInstance;
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(Boolean(window.Razorpay)), 4500);

    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      if (existing.getAttribute("data-loaded") === "1" || existing.getAttribute("data-error") === "1") {
        existing.remove();
      } else {
        existing.addEventListener("load", () => finish(Boolean(window.Razorpay)), { once: true });
        existing.addEventListener("error", () => finish(false), { once: true });
        return;
      }
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => {
      script.setAttribute("data-loaded", "1");
      finish(Boolean(window.Razorpay));
    };
    script.onerror = () => {
      script.setAttribute("data-error", "1");
      finish(false);
    };
    document.body.appendChild(script);
  });
}

function CartCheckoutPage({
  cart,
  currency,
  onUpdateQty,
  onRemove,
  onClearCart,
  onContinue,
}: {
  cart: CartItem[];
  currency: string;
  onUpdateQty: (key: string, delta: number) => void;
  onRemove: (key: string) => void;
  onClearCart: () => void;
  onContinue: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pincode, setPincode] = useState("");
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"online" | "cod">("online");
  const [placing, setPlacing] = useState(false);
  const [payStatus, setPayStatus] = useState<string | null>(null);
  const [hostedLinkUrl, setHostedLinkUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [placedOrder, setPlacedOrder] = useState<{ orderId: string; total: number; method: string; discount: number; bogoUnlocked: boolean } | null>(null);
  const [razorpayEnabled, setRazorpayEnabled] = useState(false);

  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.qty, 0);
  const bogoUnlocked = subtotal > 1099;
  const isCouponValid = appliedCoupon === "BREW15" && subtotal > 499;
  const discount = isCouponValid ? Math.round(subtotal * 0.15) : 0;
  const codFee = paymentMethod === "cod" && cart.length > 0 ? 40 : 0;
  const grandTotal = Math.max(0, subtotal - discount + codFee);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/payment/config", { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.razorpay_enabled === "boolean") setRazorpayEnabled(d.razorpay_enabled);
      })
      .catch(() => {});

    // Handle redirect return from Razorpay Hosted Payment Link
    const params = new URLSearchParams(window.location.search);
    const plinkId = params.get("razorpay_payment_link_id");
    const paymentId = params.get("razorpay_payment_id");
    const sig = params.get("razorpay_signature");
    if (plinkId && paymentId && sig) {
      setPlacing(true);
      setPayStatus("Verifying Razorpay payment...");
      fetch("/api/payment/razorpay/verify-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          razorpay_payment_link_id: plinkId,
          razorpay_payment_link_reference_id: params.get("razorpay_payment_link_reference_id") || "",
          razorpay_payment_link_status: params.get("razorpay_payment_link_status") || "",
          razorpay_payment_id: paymentId,
          razorpay_signature: sig,
        }),
      })
        .then(async (r) => {
          const data = await r.json().catch(() => ({}));
          if (!r.ok) throw new Error(data.error || "Payment verification failed");
          setPlacedOrder({
            orderId: data.order_id,
            total: data.total,
            discount: data.discount ?? 0,
            bogoUnlocked: Boolean(data.bogo_unlocked),
            method: `Razorpay Paid (${paymentId})`,
          });
          onClearCart();
        })
        .catch((err) => setError(err instanceof Error ? err.message : "Payment verification failed"))
        .finally(() => {
          setPlacing(false);
          setPayStatus(null);
          window.history.replaceState({}, "", window.location.pathname);
        });
    }
    return () => controller.abort();
  }, [onClearCart]);

  useEffect(() => {
    if (appliedCoupon === "BREW15" && subtotal <= 499) {
      setAppliedCoupon(null);
      setCouponMessage("Subtotal dropped to ₹499 or below — BREW15 removed.");
    }
  }, [appliedCoupon, subtotal]);

  const applyCoupon = (codeOverride?: string) => {
    const code = (codeOverride ?? couponInput).trim().toUpperCase();
    setCouponMessage(null);
    if (!code) return;
    if (code !== "BREW15") {
      setAppliedCoupon(null);
      setCouponMessage("Invalid code. Try BREW15 for 15% off on orders above ₹499.");
      return;
    }
    if (subtotal <= 499) {
      setAppliedCoupon(null);
      setCouponMessage(`Add ${currency}${500 - subtotal} more to unlock BREW15 (min order above ₹499).`);
      return;
    }
    setCouponInput("BREW15");
    setAppliedCoupon("BREW15");
    setCouponMessage("BREW15 applied — 15% discount unlocked!");
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput("");
    setCouponMessage(null);
  };

  const inputClass =
    "h-12 w-full border border-[var(--line)] bg-[var(--panel)] px-4 text-[15px] text-[var(--fg)] outline-none transition-colors placeholder:text-[var(--faint)] focus:border-[var(--fg)]";

  const submitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanPin = pincode.trim() || "560034";
    if (cleanName.length < 2) {
      setError("Please enter your full name (at least 2 characters).");
      return;
    }
    if (!/^\d{10}$/.test(cleanPhone)) {
      setError("Please enter a valid 10-digit phone number.");
      return;
    }
    if (!/^\d{6}$/.test(cleanPin)) {
      setError("Please enter a valid 6-digit pin code.");
      return;
    }
    if (cart.length === 0) return;

    setPlacing(true);
    setPayStatus(null);
    setHostedLinkUrl(null);
    const itemsPayload = cart.map((c) => ({ id: c.product.id, size: c.size, qty: c.qty }));
    const couponCode = isCouponValid ? "BREW15" : "";

    const openHostedFallback = async () => {
      setPayStatus("Creating Razorpay hosted payment link...");
      const linkRes = await fetch("/api/payment/razorpay/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: cleanName,
          customer_phone: cleanPhone,
          pincode: cleanPin,
          cart_items: itemsPayload,
          coupon: couponCode,
          callback_url: `${window.location.origin}/`,
        }),
      });
      const linkData = await linkRes.json().catch(() => ({}));
      if (!linkRes.ok || !linkData.short_url) {
        throw new Error(linkData.error || "Unable to open Razorpay Checkout.");
      }
      setHostedLinkUrl(linkData.short_url);
      setPayStatus("Redirecting to Razorpay Checkout page...");
      setPlacing(false);
      window.open(linkData.short_url, "_blank", "noopener,noreferrer");
    };

    try {
      let isRzp = razorpayEnabled;
      if (paymentMethod === "online" && !isRzp) {
        const cfgRes = await fetch("/api/payment/config");
        const cfg = await cfgRes.json().catch(() => ({}));
        isRzp = Boolean(cfg.razorpay_enabled);
        if (isRzp) setRazorpayEnabled(true);
      }

      if (paymentMethod === "online" && isRzp) {
        setPayStatus("Connecting to Razorpay...");
        const sdkLoaded = await loadRazorpayScript();
        if (!sdkLoaded || !window.Razorpay) {
          await openHostedFallback();
          return;
        }

        setPayStatus("Preparing secure Razorpay order...");
        const rzpRes = await fetch("/api/payment/razorpay/order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            customer_name: cleanName,
            customer_phone: cleanPhone,
            pincode: cleanPin,
            cart_items: itemsPayload,
            coupon: couponCode,
          }),
        });
        const rzpText = await rzpRes.text();
        const rzpOrder = rzpText ? JSON.parse(rzpText) : {};
        if (!rzpRes.ok) throw new Error(rzpOrder.error || "Unable to initiate Razorpay payment");

        const rzp = new window.Razorpay({
          key: rzpOrder.key_id,
          amount: rzpOrder.amount,
          currency: rzpOrder.currency,
          name: "Daily Brew",
          description: "Fresh Roasted Coffee & Cold Brew",
          order_id: rzpOrder.razorpay_order_id,
          prefill: { name: cleanName, contact: cleanPhone },
          theme: { color: "#0b0b0b" },
          modal: {
            ondismiss: () => {
              setPlacing(false);
              setPayStatus(null);
              setError("Payment cancelled before completion.");
            },
          },
          handler: async (response: RazorpaySuccessResponse) => {
            setPayStatus("Verifying payment signature...");
            try {
              const verifyRes = await fetch("/api/payment/razorpay/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              const vText = await verifyRes.text();
              const vData = vText ? JSON.parse(vText) : {};
              if (!verifyRes.ok) throw new Error(vData.error || "Payment verification failed");
              setPlacedOrder({
                orderId: vData.order_id,
                total: vData.total ?? grandTotal,
                discount: vData.discount ?? discount,
                bogoUnlocked: Boolean(vData.bogo_unlocked ?? bogoUnlocked),
                method: `Razorpay Paid (${response.razorpay_payment_id})`,
              });
              onClearCart();
              setAppliedCoupon(null);
              setCouponInput("");
              setCouponMessage(null);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Payment verification failed");
            } finally {
              setPlacing(false);
              setPayStatus(null);
            }
          },
        });
        rzp.on("payment.failed", (evt) => {
          setError(evt.error?.description || "Payment failed. Please try again.");
          setPlacing(false);
          setPayStatus(null);
        });
        setPayStatus("Razorpay checkout opened — complete payment in the popup.");
        rzp.open();
        window.setTimeout(async () => {
          const modal = document.querySelector(".razorpay-container") as HTMLElement | null;
          if (!modal || modal.offsetParent === null) {
            setPlacing(false);
            try {
              const linkRes = await fetch("/api/payment/razorpay/link", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  customer_name: cleanName,
                  customer_phone: cleanPhone,
                  pincode: cleanPin,
                  cart_items: itemsPayload,
                  coupon: couponCode,
                  callback_url: `${window.location.origin}/`,
                }),
              });
              const linkData = await linkRes.json().catch(() => ({}));
              if (linkRes.ok && linkData.short_url) {
                setHostedLinkUrl(linkData.short_url);
                setPayStatus("Popup blocked by browser/Shields? Use the Razorpay hosted link below:");
                return;
              }
            } catch {
              // ignore fallback error
            }
            setPayStatus("If Razorpay popup didn't open, allow popups/Brave Shields for localhost.");
          }
        }, 2200);
        return;
      }

      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customer_name: cleanName,
          customer_phone: cleanPhone,
          pincode: cleanPin,
          cart_items: itemsPayload,
          coupon: couponCode,
          payment_method: paymentMethod,
        }),
      });
      const text = await res.text();
      const data = text ? JSON.parse(text) : {};
      if (!res.ok) throw new Error(data.error || "Order failed");
      setPlacedOrder({
        orderId: data.order_id,
        total: data.total ?? grandTotal,
        discount: data.discount ?? discount,
        bogoUnlocked: Boolean(data.bogo_unlocked ?? bogoUnlocked),
        method: paymentMethod === "online" ? "Online (Razorpay Ready)" : "Cash on Delivery",
      });
      onClearCart();
      setAppliedCoupon(null);
      setCouponInput("");
      setCouponMessage(null);
      setPlacing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place order");
      setPlacing(false);
    }
  };

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Cart and Checkout"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 top-16 z-40 overflow-y-auto bg-[var(--bg)] md:top-[72px]"
    >
      <div className="mx-auto max-w-[1120px] px-4 py-12 md:px-8">
        <div className="mb-3 flex items-center gap-3">
          <span className="eyebrow tnum">01</span>
          <span className="eyebrow">Order Bag &amp; Checkout</span>
        </div>
        <h1 className="display-sm">Your Cart</h1>

        {placedOrder ? (
          <div className="mt-8 border border-[var(--line)] bg-[var(--panel)] p-10">
            <div className="eyebrow tnum">ORDER CONFIRMED · {placedOrder.orderId}</div>
            <h2 className="mt-3 text-2xl font-medium">Thank you. Your brew is packed for dispatch.</h2>
            <p className="mt-2 border-l-2 border-[var(--orange)] pl-3 text-[15px] text-[var(--muted)]">
              Total Paid: {currency}{placedOrder.total}
              {placedOrder.discount > 0 ? ` (Saved ${currency}${placedOrder.discount} with BREW15)` : ""}
              {placedOrder.bogoUnlocked ? " · +1 Free BOGO Brew included!" : ""} · {placedOrder.method}. Order ID <strong>{placedOrder.orderId}</strong> is now live in Support Ops.
            </p>
            <button
              type="button"
              onClick={onContinue}
              className="mt-8 flex h-12 items-center rounded-full bg-[var(--fg)] px-7 text-[14px] font-medium text-[var(--bg)]"
            >
              Return to Shelf
            </button>
          </div>
        ) : cart.length === 0 ? (
          <div className="mt-8 border border-[var(--line)] bg-[var(--panel)] p-10">
            <p className="body-copy">Your cart is currently empty.</p>
            <button
              type="button"
              onClick={onContinue}
              className="mt-6 flex h-12 items-center rounded-full bg-[var(--fg)] px-7 text-[14px] font-medium text-[var(--bg)]"
            >
              Browse Coffee Shelf
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-px border border-[var(--line)] bg-[var(--line)] lg:grid-cols-[1.15fr_0.85fr]">
            <div className="divide-y divide-[var(--line)] bg-[var(--bg)]">
              {cart.map((item, idx) => (
                <div key={item.key} className="flex items-center gap-3 p-4 sm:gap-5 sm:p-6">
                  <span className="eyebrow tnum hidden sm:inline">{String(idx + 1).padStart(2, "0")}</span>
                  <div className="h-16 w-12 shrink-0 sm:h-20 sm:w-14">
                    <ProductArt p={item.product} className="size-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[16px] font-medium">{item.product.name}</div>
                    <div className="tnum text-[13px] text-[var(--muted)]">{item.size} · {currency}{item.unitPrice}</div>
                    <div className="mt-3 flex items-center gap-3">
                      <div className="flex h-9 items-center border border-[var(--line)] bg-[var(--panel)]">
                        <button type="button" onClick={() => onUpdateQty(item.key, -1)} className="grid h-full w-8 place-items-center"><Minus className="size-3.5" /></button>
                        <span className="tnum w-7 text-center text-[13px]">{item.qty}</span>
                        <button type="button" onClick={() => onUpdateQty(item.key, 1)} className="grid h-full w-8 place-items-center"><Plus className="size-3.5" /></button>
                      </div>
                      <button type="button" onClick={() => onRemove(item.key)} aria-label="Remove item" className="text-[var(--faint)] hover:text-[var(--orange)]">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                  <div className="tnum text-[16px] font-semibold">{currency}{item.unitPrice * item.qty}</div>
                </div>
              ))}
            </div>

            <form onSubmit={submitOrder} className="space-y-4 bg-[var(--bg)] p-6 sm:p-8">
              <div className="eyebrow">02 · Delivery &amp; Payment</div>
              <input type="text" placeholder="Full Name *" value={name} onChange={(e) => setName(e.target.value)} className={inputClass} />
              <input type="tel" placeholder="Phone Number (e.g. 9876500011) *" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} />
              <input type="text" placeholder="Pin Code (e.g. 560034)" value={pincode} onChange={(e) => setPincode(e.target.value)} className={inputClass} />

              <fieldset className="space-y-px border border-[var(--line)] bg-[var(--line)]">
                <label className={cn("flex cursor-pointer items-center justify-between bg-[var(--bg)] p-4 text-[14px]", paymentMethod === "online" && "bg-[var(--panel)] ring-1 ring-inset ring-[var(--fg)]")}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="pay" checked={paymentMethod === "online"} onChange={() => setPaymentMethod("online")} className="sr-only" />
                    <CreditCard className="size-4" />
                    <span>
                      <strong className="block font-medium">Online (Razorpay)</strong>
                      <small className="text-[12px] text-[var(--muted)]">{razorpayEnabled ? "Test Mode Connected · Free shipping" : "Free shipping · API key ready"}</small>
                    </span>
                  </span>
                  <span className="eyebrow !text-[var(--fg)]">FREE</span>
                </label>

                <label className={cn("flex cursor-pointer items-center justify-between bg-[var(--bg)] p-4 text-[14px]", paymentMethod === "cod" && "bg-[var(--panel)] ring-1 ring-inset ring-[var(--fg)]")}>
                  <span className="flex items-center gap-3">
                    <input type="radio" name="pay" checked={paymentMethod === "cod"} onChange={() => setPaymentMethod("cod")} className="sr-only" />
                    <Banknote className="size-4" />
                    <span>
                      <strong className="block font-medium">Cash on Delivery (COD)</strong>
                      <small className="text-[12px] text-[var(--muted)]">Pay at doorstep</small>
                    </span>
                  </span>
                  <span className="eyebrow tnum !text-[var(--fg)]">+{currency}40</span>
                </label>
              </fieldset>

              <div className="space-y-2 border-t border-[var(--line)] pt-3">
                <div className="flex items-center justify-between">
                  <span className="eyebrow">03 · Promo Coupon</span>
                  {!isCouponValid && (
                    <button
                      type="button"
                      onClick={() => applyCoupon("BREW15")}
                      className="text-[11px] font-semibold text-[var(--orange)] underline-offset-2 hover:underline"
                    >
                      Tap to apply BREW15 (15% off &gt; ₹499)
                    </button>
                  )}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Enter code (e.g. BREW15)"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    className="h-11 min-w-0 flex-1 border border-[var(--line)] bg-[var(--panel)] px-3 text-[13px] uppercase text-[var(--fg)] outline-none placeholder:normal-case placeholder:text-[var(--faint)] focus:border-[var(--fg)] sm:px-3.5 sm:text-[14px]"
                  />
                  {isCouponValid ? (
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="flex h-11 items-center rounded-full border border-[var(--line)] px-4 text-[12px] font-medium hover:border-[var(--fg)]"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => applyCoupon()}
                      className="flex h-11 items-center rounded-full bg-[var(--fg)] px-5 text-[12px] font-medium text-[var(--bg)] hover:opacity-85"
                    >
                      Apply
                    </button>
                  )}
                </div>
                {couponMessage && (
                  <p className="border-l-2 border-[var(--orange)] pl-2.5 text-[12px] text-[var(--fg)]">{couponMessage}</p>
                )}
              </div>

              <div className="border-t border-[var(--line)] pt-3">
                {bogoUnlocked ? (
                  <p className="border-l-2 border-[#ff5b14] bg-[#ff5b14]/10 p-2.5 text-[12px] font-semibold text-[var(--fg)]">
                    BUY 1 GET 1 FREE UNLOCKED — +1 Free Bonus {cart[0]?.product.short} Pack added at ₹0!
                  </p>
                ) : (
                  <p className="border-l-2 border-[var(--line)] pl-2.5 text-[12px] text-[var(--muted)]">
                    Add <strong className="text-[var(--fg)]">{currency}{1100 - subtotal}</strong> more to unlock{" "}
                    <strong className="text-[#ff5b14]">Buy 1 Get 1 Free</strong> (orders above ₹1,099).
                  </p>
                )}
              </div>

              <div className="tnum space-y-1.5 border-t border-[var(--line)] pt-4 text-[14px]">
                <div className="flex justify-between text-[var(--muted)]"><span>Subtotal</span><span>{currency}{subtotal}</span></div>
                {bogoUnlocked && (
                  <div className="flex justify-between font-medium text-[#ff5b14]">
                    <span>Buy 1 Get 1 Bonus</span>
                    <span>FREE (₹0)</span>
                  </div>
                )}
                {isCouponValid && (
                  <div className="flex justify-between font-medium text-[var(--orange)]">
                    <span>Discount (BREW15 · 15%)</span>
                    <span>-{currency}{discount}</span>
                  </div>
                )}
                <div className="flex justify-between text-[var(--muted)]"><span>Shipping / COD</span><span>{codFee > 0 ? `${currency}${codFee}` : "Free"}</span></div>
                <div className="flex justify-between text-[18px] font-semibold"><span>Total</span><span>{currency}{grandTotal}</span></div>
              </div>

              {payStatus && (
                <p className="border-l-2 border-[var(--fg)] pl-3 text-[12px] text-[var(--muted)]">{payStatus}</p>
              )}
              {hostedLinkUrl && (
                <a
                  href={hostedLinkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-11 w-full items-center justify-center rounded-full border border-[#ff5b14] bg-[#ff5b14]/10 px-4 text-[13px] font-semibold text-[#ff5b14] hover:bg-[#ff5b14] hover:text-white"
                >
                  Open Razorpay Hosted Payment Page →
                </a>
              )}
              {error && (
                <p className="border-l-4 border-[#ff5b14] bg-[#ff5b14]/12 px-3.5 py-2.5 text-[13px] font-medium text-[var(--fg)]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={placing}
                className="flex h-12 w-full items-center justify-center rounded-full bg-[var(--fg)] text-[14px] font-medium text-[var(--bg)] transition-opacity hover:opacity-85 disabled:opacity-50"
              >
                {placing ? "Placing Order..." : paymentMethod === "online" ? `Pay ${currency}${grandTotal} Online` : `Place COD Order (${currency}${grandTotal})`}
              </button>
            </form>
          </div>
        )}
      </div>
    </motion.div>
  );
}
