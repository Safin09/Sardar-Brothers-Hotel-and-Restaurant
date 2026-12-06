import { NavLink } from "react-router-dom";
import {
  Home,
  ShoppingBag,
  UtensilsCrossed,
  Wallet,
  History,
  CalendarRange,
  BarChart3,
  BookOpen,
  Settings,
  Store,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
}

export function Sidebar({ collapsed, onToggleCollapse }: SidebarProps) {
  const { t } = useTranslation();
  const { settings } = useSettings();

  const mainLinks = [
    { to: "/", label: t("nav.dashboard"), icon: Home, end: true },
    { to: "/daily-sales", label: t("nav.dailySales"), icon: ShoppingBag },
    { to: "/food-items", label: t("nav.foodItems"), icon: UtensilsCrossed },
    { to: "/expenses", label: t("nav.expenses"), icon: Wallet },
    { to: "/transactions", label: t("nav.transactions"), icon: History },
  ];

  const reportAndSetupLinks = [
    { to: "/reports", label: t("nav.reports"), icon: PieChart, end: true },
    { to: "/reports/monthly", label: t("nav.monthlyReports"), icon: CalendarRange },
    { to: "/reports/yearly", label: t("nav.yearlyReports"), icon: BarChart3 },
    { to: "/menu", label: t("nav.menu"), icon: BookOpen },
    { to: "/settings", label: t("nav.settings"), icon: Settings },
  ];

  const renderLinks = (
    items: Array<{
      to: string;
      label: string;
      icon: typeof Home;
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
          title={collapsed ? item.label : undefined}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 min-h-[44px] text-sm font-medium transition-colors",
              collapsed && "justify-center px-2",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )
          }
        >
          <Icon className="h-5 w-5 shrink-0" />
          {!collapsed && <span className="truncate">{item.label}</span>}
        </NavLink>
      );
    });

  return (
    <aside
      className={cn(
        "hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block no-print transition-all duration-200",
        collapsed ? "lg:w-20" : "lg:w-64"
      )}
    >
      <div className="flex h-full flex-col bg-card border-r">
        {/* Brand header */}
        <div
          className={cn(
            "flex h-16 items-center border-b px-3 gap-2",
            collapsed ? "justify-center" : "justify-between px-4"
          )}
        >
          <div className="flex items-center gap-3 min-w-0">
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.restaurantName}
                className="h-10 w-10 rounded-xl object-cover border shrink-0 bg-background"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Store className="h-5 w-5" />
              </div>
            )}
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-tight">
                  {settings.restaurantName || "Sardar Hotel"}
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  {t("common.appName")}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation items */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-2">
                {t("nav.menuSectionMain")}
              </p>
            )}
            {renderLinks(mainLinks)}
          </div>

          <div className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/80 mb-2">
                {t("nav.menuSectionFinance")}
              </p>
            )}
            {renderLinks(reportAndSetupLinks)}
          </div>
        </nav>

        {/* Collapse / Footer controls */}
        <div className="border-t p-3 space-y-2">
          <button
            type="button"
            onClick={onToggleCollapse}
            title={
              collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")
            }
            aria-label={
              collapsed ? t("nav.expandSidebar") : t("nav.collapseSidebar")
            }
            className={cn(
              "flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-foreground min-h-[40px]",
              collapsed && "justify-center px-2"
            )}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span className="truncate">{t("nav.collapseSidebar")}</span>
              </>
            )}
          </button>

          {!collapsed && (
            <div className="px-2 text-[11px] text-muted-foreground flex items-center justify-between">
              <span>{t("common.timezoneNotice")}</span>
              <span className="font-semibold text-foreground">
                {settings.currencySymbol} {settings.currencyCode}
              </span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
