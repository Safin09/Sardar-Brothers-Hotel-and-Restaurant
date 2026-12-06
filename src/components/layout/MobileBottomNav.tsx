import { useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import {
  Home,
  ShoppingBag,
  UtensilsCrossed,
  BarChart3,
  LayoutGrid,
  Wallet,
  History,
  BookOpen,
  Settings,
  ChevronRight,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function MobileBottomNav() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [moreOpen, setMoreOpen] = useState(false);

  const isReportsActive = pathname.startsWith("/reports");
  const isMoreActive =
    pathname.startsWith("/expenses") ||
    pathname.startsWith("/transactions") ||
    pathname.startsWith("/menu") ||
    pathname.startsWith("/settings");

  const primaryTabs = [
    { to: "/", label: t("nav.home"), icon: Home, end: true },
    { to: "/daily-sales", label: t("nav.sales"), icon: ShoppingBag },
    { to: "/food-items", label: t("nav.foodItems"), icon: UtensilsCrossed },
  ];

  const moreItems = [
    {
      to: "/expenses",
      label: t("nav.expenses"),
      icon: Wallet,
      tone: "bg-rose-500/12 text-rose-600 dark:text-rose-400",
    },
    {
      to: "/transactions",
      label: t("nav.transactions"),
      icon: History,
      tone: "bg-sky-500/12 text-sky-600 dark:text-sky-400",
    },
    {
      to: "/menu",
      label: t("nav.menu"),
      icon: BookOpen,
      tone: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    },
    {
      to: "/settings",
      label: t("nav.settings"),
      icon: Settings,
      tone: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    },
  ];

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 backdrop-blur supports-[backdrop-filter]:bg-card/85 shadow-[0_-4px_20px_rgba(0,0,0,0.06)] lg:hidden no-print pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-5 h-16 max-w-xl mx-auto px-1">
          {primaryTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors min-h-[48px]",
                    isActive
                      ? "text-primary"
                      : "text-muted-foreground hover:text-foreground"
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span
                      className={cn(
                        "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                        isActive && "bg-primary/15 text-primary"
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="truncate max-w-full leading-none">
                      {tab.label}
                    </span>
                  </>
                )}
              </NavLink>
            );
          })}

          <NavLink
            to="/reports"
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors min-h-[48px]",
              isReportsActive
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span
              className={cn(
                "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                isReportsActive && "bg-primary/15 text-primary"
              )}
            >
              <BarChart3 className="h-5 w-5" />
            </span>
            <span className="truncate max-w-full leading-none">
              {t("nav.reports")}
            </span>
          </NavLink>

          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            data-testid="mobile-more-btn"
            className={cn(
              "flex flex-col items-center justify-center gap-1 rounded-xl px-1 py-1.5 text-[11px] font-semibold transition-colors min-h-[48px]",
              isMoreActive
                ? "text-primary"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <span
              className={cn(
                "flex h-7 w-11 items-center justify-center rounded-full transition-colors",
                isMoreActive && "bg-primary/15 text-primary"
              )}
            >
              <LayoutGrid className="h-5 w-5" />
            </span>
            <span className="truncate max-w-full leading-none">
              {t("nav.more")}
            </span>
          </button>
        </div>
      </nav>

      {/* More Options Sheet Dialog */}
      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl">{t("nav.moreMenuTitle")}</DialogTitle>
            <DialogDescription>{t("nav.moreMenuSubtitle")}</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2.5 pt-1">
            {moreItems.map((item) => {
              const Icon = item.icon;
              const active = pathname.startsWith(item.to);
              return (
                <button
                  key={item.to}
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    navigate(item.to);
                  }}
                  className={cn(
                    "flex items-center justify-between rounded-xl border p-3.5 text-left transition-colors min-h-[56px]",
                    active
                      ? "border-primary bg-primary/8"
                      : "hover:bg-muted/60"
                  )}
                >
                  <div className="flex items-center gap-3.5">
                    <span
                      className={cn(
                        "flex h-10 w-10 items-center justify-center rounded-xl shrink-0",
                        item.tone
                      )}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-base font-semibold">{item.label}</span>
                  </div>
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                </button>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
