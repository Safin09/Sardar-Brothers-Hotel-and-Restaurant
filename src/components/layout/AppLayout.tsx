import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { Sidebar } from "./Sidebar";
import { Topbar } from "./Topbar";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { Button } from "@/components/ui/button";

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { pathname } = useLocation();
  const { t } = useTranslation();
  const { settings } = useSettings();

  const resolvePageTitle = (): string => {
    if (pathname === "/") return t("nav.dashboard");
    if (pathname.startsWith("/daily-sales")) return t("nav.dailySales");
    if (pathname.startsWith("/food-items")) return t("nav.foodItems");
    if (pathname.startsWith("/expenses")) return t("nav.expenses");
    if (pathname.startsWith("/transactions")) return t("nav.transactions");
    if (pathname.startsWith("/reports/monthly")) return t("nav.monthlyReports");
    if (pathname.startsWith("/reports/yearly")) return t("nav.yearlyReports");
    if (pathname.startsWith("/menu")) return t("nav.menu");
    if (pathname.startsWith("/settings")) return t("nav.settings");
    return t("nav.dashboard");
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />

      <div className="lg:pl-64 flex min-h-screen flex-col">
        <Topbar
          onOpenMobileMenu={() => setMobileOpen(true)}
          pageTitle={resolvePageTitle()}
        />

        {settings.hasDemoData && (
          <div className="border-b bg-amber-50/90 dark:bg-amber-950/30 px-4 sm:px-6 py-2 no-print">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                <Sparkles className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span className="font-semibold">
                  {t("common.demoDataActive")}:
                </span>
                <span className="text-amber-800/90 dark:text-amber-200/80">
                  {t("common.demoDataHint")}
                </span>
              </div>
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-7 text-xs border-amber-300 bg-white/80 hover:bg-white dark:border-amber-800 dark:bg-amber-950/60"
              >
                <Link to="/settings">{t("common.manageInSettings")}</Link>
              </Button>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6 print-container">
          <div className="mx-auto max-w-7xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
