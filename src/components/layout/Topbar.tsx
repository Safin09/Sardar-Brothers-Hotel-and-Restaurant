import { Menu, Moon, Sun, Languages } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/i18n";
import { useSettings } from "@/hooks/useSettings";
import { cn } from "@/lib/utils";

interface TopbarProps {
  onOpenMobileMenu: () => void;
  pageTitle: string;
}

export function Topbar({ onOpenMobileMenu, pageTitle }: TopbarProps) {
  const { language, t } = useTranslation();
  const { settings, setLanguagePreference, setThemePreference } = useSettings();

  const isDark =
    settings.theme === "dark" ||
    (settings.theme === "system" &&
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches);

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b bg-background/95 px-4 sm:px-6 backdrop-blur supports-[backdrop-filter]:bg-background/80 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <Button
          variant="outline"
          size="icon"
          onClick={onOpenMobileMenu}
          className="lg:hidden shrink-0"
          aria-label="Menu"
        >
          <Menu className="h-5 w-5" />
        </Button>
        <h1 className="truncate text-base sm:text-lg font-semibold">
          {pageTitle}
        </h1>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {/* One-click Language Switcher (English | বাংলা) */}
        <div
          role="group"
          aria-label={t("topbar.language")}
          className="inline-flex items-center rounded-lg border bg-muted/60 p-0.5 shadow-sm"
        >
          <span className="hidden sm:inline-flex items-center pl-2 pr-1 text-muted-foreground">
            <Languages className="h-3.5 w-3.5" />
          </span>
          <button
            type="button"
            onClick={() => void setLanguagePreference("en")}
            data-testid="lang-switch-en"
            className={cn(
              "rounded-md px-2.5 py-1 text-xs font-semibold transition-all",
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
              "rounded-md px-2.5 py-1 text-xs font-semibold transition-all",
              language === "bn"
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            বাংলা
          </button>
        </div>

        {/* Quick Light / Dark theme toggle */}
        <Button
          variant="outline"
          size="icon"
          onClick={() =>
            void setThemePreference(isDark ? "light" : "dark", true)
          }
          title={t("topbar.toggleTheme")}
          aria-label={t("topbar.toggleTheme")}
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
