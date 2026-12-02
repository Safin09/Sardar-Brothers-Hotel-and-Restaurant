import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  ClipboardCheck,
  UtensilsCrossed,
  Wallet,
  History,
  CalendarRange,
  BarChart3,
  BookOpen,
  Settings,
  X,
  Store,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const { t } = useTranslation();
  const { settings } = useSettings();

  const mainLinks = [
    { to: "/", label: t("nav.dashboard"), icon: LayoutDashboard, end: true },
    { to: "/daily-sales", label: t("nav.dailySales"), icon: ClipboardCheck },
    { to: "/food-items", label: t("nav.foodItems"), icon: UtensilsCrossed },
    { to: "/expenses", label: t("nav.expenses"), icon: Wallet },
    { to: "/transactions", label: t("nav.transactions"), icon: History },
  ];

  const reportAndSetupLinks = [
    { to: "/reports/monthly", label: t("nav.monthlyReports"), icon: CalendarRange },
    { to: "/reports/yearly", label: t("nav.yearlyReports"), icon: BarChart3 },
    { to: "/menu", label: t("nav.menu"), icon: BookOpen },
    { to: "/settings", label: t("nav.settings"), icon: Settings },
  ];

  const renderLinks = (
    items: Array<{
      to: string;
      label: string;
      icon: typeof LayoutDashboard;
      end?: boolean;
    }>
  ) =>
    items.map((item) => {
      const Icon = item.icon;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          onClick={onCloseMobile}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )
          }
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="truncate">{item.label}</span>
        </NavLink>
      );
    });

  const navContent = (
    <div className="flex h-full flex-col bg-card border-r">
      {/* Brand header */}
      <div className="flex h-16 items-center justify-between gap-3 border-b px-4">
        <div className="flex items-center gap-3 min-w-0">
          {settings.logoUrl ? (
            <img
              src={settings.logoUrl}
              alt={settings.restaurantName}
              className="h-9 w-9 rounded-lg object-cover border shrink-0 bg-background"
            />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <Store className="h-5 w-5" />
            </div>
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-bold leading-tight">
              {settings.restaurantName || "Sardar Hotel"}
            </p>
            <p className="truncate text-[11px] text-muted-foreground">
              {t("common.appName")}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted lg:hidden"
          aria-label={t("common.close")}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation items */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-2">
            {t("nav.menuSectionMain")}
          </p>
          {renderLinks(mainLinks)}
        </div>

        <div className="space-y-1">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-2">
            {t("nav.menuSectionFinance")}
          </p>
          {renderLinks(reportAndSetupLinks)}
        </div>
      </nav>

      {/* Footer info */}
      <div className="border-t px-4 py-3 text-[11px] text-muted-foreground flex items-center justify-between">
        <span>{t("common.timezoneNotice")}</span>
        <span className="font-semibold text-foreground">
          {settings.currencySymbol} {settings.currencyCode}
        </span>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 no-print">
        {navContent}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm"
            onClick={onCloseMobile}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}
