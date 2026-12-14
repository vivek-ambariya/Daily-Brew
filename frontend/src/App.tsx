import { lazy, Suspense, useState } from "react";
import { CustomerHome } from "@/components/ui/customer-home";
import { BrewBuddyChat } from "@/components/ui/brew-buddy-chat";
import type { CartItem } from "@/components/ui/coffee-product-shelf";

const GlassyDashboard = lazy(() => import("@/components/ui/glassy-dashboard"));
const CoffeeProductShelf = lazy(() =>
  import("@/components/ui/coffee-product-shelf").then((m) => ({ default: m.CoffeeProductShelf })),
);

export function App() {
  const [view, setView] = useState<"home" | "shelf" | "cart" | "dashboard">(() =>
    typeof window !== "undefined" && window.location.search.includes("razorpay_payment_link_id=") ? "cart" : "home",
  );
  const [cart, setCart] = useState<CartItem[]>([]);

  const totalItems = cart.reduce((sum, item) => sum + item.qty, 0);

  if (view === "dashboard") {
    return (
      <Suspense fallback={<div className="p-8 text-sm text-[var(--muted)]">Loading Operations Console...</div>}>
        <GlassyDashboard
          workspaceName="DAILY BREW"
          onOpenStore={() => setView("home")}
        />
      </Suspense>
    );
  }

  return (
    <>
      {view === "home" && (
        <CustomerHome
          cartCount={totalItems}
          onOrderCoffee={() => setView("shelf")}
          onOpenCart={() => setView("cart")}
          onOpenDashboard={() => setView("dashboard")}
        />
      )}

      {(view === "shelf" || view === "cart") && (
        <Suspense fallback={<div className="p-8 text-sm text-[var(--muted)]">Loading Coffee Shelf...</div>}>
          <CoffeeProductShelf
            key={view}
            initialCartOpen={view === "cart"}
            cart={cart}
            setCart={setCart}
            backHomeLabel="Home"
            onCloseInitialCart={view === "cart" ? () => setView("home") : undefined}
            onBackToDashboard={() => setView("home")}
          />
        </Suspense>
      )}

      <BrewBuddyChat />
    </>
  );
}

export default App;
