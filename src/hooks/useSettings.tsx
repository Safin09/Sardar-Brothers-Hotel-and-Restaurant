import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  AppSettingsDTO,
  LanguageOption,
  ThemeOption,
} from "@shared/types";
import { apiRequest } from "@/lib/api";
import { useTranslation } from "@/i18n";

const THEME_STORAGE_KEY = "app_theme";

const DEFAULT_SETTINGS: AppSettingsDTO = {
  id: 1,
  restaurantName: "Sardar Hotel",
  logoUrl: null,
  address: "",
  contactNumber: "",
  currencyCode: "BDT",
  currencySymbol: "৳",
  dateFormat: "DD/MM/YYYY",
  theme: "light",
  language: "en",
  updatedAt: new Date().toISOString(),
  hasDemoData: false,
};

interface SettingsContextValue {
  settings: AppSettingsDTO;
  loading: boolean;
  refreshSettings: () => Promise<void>;
  setThemePreference: (theme: ThemeOption, persist?: boolean) => Promise<void>;
  setLanguagePreference: (lang: LanguageOption) => Promise<void>;
  applySettingsUpdate: (updated: AppSettingsDTO) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

function applyThemeToDocument(theme: ThemeOption) {
  const root = document.documentElement;
  const prefersDark =
    window.matchMedia &&
    window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolvedDark =
    theme === "dark" || (theme === "system" && prefersDark);

  root.classList.toggle("dark", resolvedDark);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}

function getInitialTheme(): ThemeOption {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark" || saved === "system") {
      return saved;
    }
  } catch {
    // ignore
  }
  return "light";
}

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const { setLanguage } = useTranslation();
  const [settings, setSettings] = useState<AppSettingsDTO>(() => ({
    ...DEFAULT_SETTINGS,
    theme: getInitialTheme(),
  }));
  const [loading, setLoading] = useState(true);
  const manualLangChangeRef = useRef(false);

  useEffect(() => {
    applyThemeToDocument(settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    if (settings.theme !== "system") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const listener = () => applyThemeToDocument("system");
    mq.addEventListener("change", listener);
    return () => mq.removeEventListener("change", listener);
  }, [settings.theme]);

  const refreshSettings = useCallback(async () => {
    try {
      const data = await apiRequest<AppSettingsDTO>("/api/settings");
      setSettings(data);
      applyThemeToDocument(data.theme);
      if (!manualLangChangeRef.current) {
        setLanguage(data.language);
      }
      if (data.restaurantName) {
        document.title = `${data.restaurantName} — RMS`;
      }
    } catch {
      // Keep defaults if offline/first load fails
    } finally {
      setLoading(false);
    }
  }, [setLanguage]);

  useEffect(() => {
    void refreshSettings();
  }, [refreshSettings]);

  const applySettingsUpdate = useCallback(
    (updated: AppSettingsDTO) => {
      setSettings(updated);
      applyThemeToDocument(updated.theme);
      setLanguage(updated.language);
      if (updated.restaurantName) {
        document.title = `${updated.restaurantName} — RMS`;
      }
    },
    [setLanguage]
  );

  const setThemePreference = useCallback(
    async (theme: ThemeOption, persist = true) => {
      setSettings((prev) => ({ ...prev, theme }));
      applyThemeToDocument(theme);
      if (persist) {
        try {
          const updated = await apiRequest<AppSettingsDTO>("/api/settings", {
            method: "PUT",
            body: JSON.stringify({ theme }),
          });
          setSettings(updated);
        } catch {
          // ignore transient save error
        }
      }
    },
    []
  );

  const setLanguagePreference = useCallback(
    async (language: LanguageOption) => {
      manualLangChangeRef.current = true;
      setLanguage(language);
      setSettings((prev) => ({ ...prev, language }));
      try {
        const updated = await apiRequest<AppSettingsDTO>("/api/settings", {
          method: "PUT",
          body: JSON.stringify({ language }),
        });
        setSettings(updated);
      } catch {
        // localStorage already preserves choice even if offline
      }
    },
    [setLanguage]
  );

  const value = useMemo(
    () => ({
      settings,
      loading,
      refreshSettings,
      setThemePreference,
      setLanguagePreference,
      applySettingsUpdate,
    }),
    [
      settings,
      loading,
      refreshSettings,
      setThemePreference,
      setLanguagePreference,
      applySettingsUpdate,
    ]
  );

  return (
    <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) {
    throw new Error("useSettings must be used within SettingsProvider");
  }
  return ctx;
}
