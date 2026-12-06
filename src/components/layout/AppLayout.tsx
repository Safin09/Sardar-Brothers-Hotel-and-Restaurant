import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { MobileBottomNav } from "./MobileBottomNav";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "sidebar_collapsed";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(SIDEBAR_STORAGE_KEY) === "true";
    } catch {
      return false;
    }
  });
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const { settings } = useSettings();

  useEffect(() => {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed));
    } catch {
      // ignore
    }
  }, [collapsed]);

  const resolvePageTitle = (): string => {
    if (pathname === "/") return t("nav.dashboard");
    if (pathname.startsWith("/daily-sales")) return t("nav.dailySales");
    if (pathname.startsWith("/food-items")) return t("nav.foodItems");
    if (pathname.startsWith("/expenses")) return t("nav.expenses");
    if (pathname.startsWith("/transactions")) return t("nav.transactions");
    if (pathname.startsWith("/reports/monthly")) return t("nav.monthlyReports");
    if (pathname.startsWith("/reports/yearly")) return t("nav.yearlyReports");
    if (pathname.startsWith("/reports")) return t("nav.reports");
    if (pathname.startsWith("/menu")) return t("nav.menu");
    if (pathname.startsWith("/settings")) return t("nav.settings");
    return t("nav.dashboard");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
      />

      <div
        className={cn(
          "flex min-h-screen flex-col transition-all duration-200",
          collapsed ? "lg:pl-20" : "lg:pl-64"
        )}
      >
        <Topbar pageTitle={resolvePageTitle()} />

        {settings.hasDemoData && (
          <div className="border-b bg-amber-50/90 dark:bg-amber-950/30 px-3 sm:px-6 py-2.5 no-print">
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 min-w-0">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="font-semibold shrink-0">
                  {t("common.demoDataActive")}
                </span>
                <span className="hidden sm:inline text-amber-800/90 dark:text-amber-200/80 truncate">
                  {t("common.demoDataHint")}
                </span>
              </div>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="min-h-9 px-3 text-xs border-amber-300 bg-white/80 hover:bg-white dark:border-amber-800 dark:bg-amber-950/60"
              >
                <Link to="/settings">{t("common.manageInSettings")}</Link>
              </Button>
            </div>
          </div>
        )}

        <main className="flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:pb-8 print-container">
          <div className="mx-auto max-w-6xl space-y-6">{children}</div>
        </main>
      </div>

      <MobileBottomNav />
    </div>
  );
}
