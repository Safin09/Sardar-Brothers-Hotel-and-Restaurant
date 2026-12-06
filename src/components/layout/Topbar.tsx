import { Moon, Sun, Languages, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { cn } from "@/lib/utils";

interface TopbarProps {
  pageTitle: string;
}

export function Topbar({ pageTitle }: TopbarProps) {
  const { language, t } = useTranslation();
  const { settings, setLanguagePreference, setThemePreference } = useSettings();

  const isDark =
    settings.theme === "dark" ||
    (settings.theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b bg-background/95 px-3 sm:px-6 backdrop-blur supports-[backdrop-filter]:bg-background/80 no-print">
      <div className="flex items-center gap-2.5 min-w-0">
        {/* Brand emblem visible on mobile where sidebar is hidden */}
        <div className="flex lg:hidden items-center shrink-0">
          {settings.logoUrl ? (
            <img
              src={settings.logoUrl}
              alt={settings.restaurantName}
              className="h-9 w-9 rounded-xl object-cover border bg-background"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Store className="h-4 w-4" />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-base sm:text-xl font-bold leading-tight">
            {pageTitle}
          </h1>
          <p className="truncate text-[11px] text-muted-foreground lg:hidden">
            {settings.restaurantName || "Sardar Hotel"}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* One-click Language Switcher (English | বাংলা) */}
        <div
          role="group"
          aria-label={t("topbar.language")}
          className="inline-flex items-center rounded-xl border bg-muted/60 p-0.5 shadow-sm"
        >
          <span className="hidden md:inline-flex items-center pl-2.5 pr-1 text-muted-foreground">
            <Languages className="h-4 w-4" />
          </span>
          <button
            type="button"
            onClick={() => void setLanguagePreference("en")}
            data-testid="lang-switch-en"
            className={cn(
              "rounded-lg px-2.5 sm:px-3 min-h-[38px] text-xs sm:text-sm font-semibold transition-colors",
              language === "en"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            English
          </button>
          <button
            type="button"
            onClick={() => void setLanguagePreference("bn")}
            data-testid="lang-switch-bn"
            className={cn(
              "rounded-lg px-2.5 sm:px-3 min-h-[38px] text-xs sm:text-sm font-semibold transition-colors",
              language === "bn"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            বাংলা
          </button>
        </div>

        {/* Light / Dark theme toggle */}
        <Button
          variant="outline"
          size="icon"
          onClick={() =>
            void setThemePreference(isDark ? "light" : "dark", true)
          }
          title={t("topbar.toggleTheme")}
          aria-label={t("topbar.toggleTheme")}
          className="h-10 w-10 sm:h-11 sm:w-11"
        >
          {isDark ? (
            <Sun className="h-4 w-4 text-amber-400" />
          ) : (
            <Moon className="h-4 w-4" />
          )}
        </Button>
      </div>
    </header>
  );
}
