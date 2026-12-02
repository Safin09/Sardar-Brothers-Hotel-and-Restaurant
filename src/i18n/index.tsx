import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { LanguageOption } from "@shared/types";
import { en } from "./en";
import { bn } from "./bn";

const STORAGE_KEY = "app_language";

type DeepRecord = { [key: string]: string | DeepRecord };

const dictionaries: Record<LanguageOption, DeepRecord> = {
  en: en as unknown as DeepRecord,
  bn: bn as unknown as DeepRecord,
};

function getNestedValue(obj: DeepRecord, path: string): string | undefined {
  const parts = path.split(".");
  let current: string | DeepRecord | undefined = obj;
  for (const part of parts) {
    if (!current || typeof current === "string") return undefined;
    current = current[part];
  }
  return typeof current === "string" ? current : undefined;
}

export function interpolate(
  template: string,
  params?: Record<string, string | number>
): string {
  if (!params) return template;
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    params[key] !== undefined ? String(params[key]) : `{{${key}}}`
  );
}

interface I18nContextValue {
  language: LanguageOption;
  setLanguage: (lang: LanguageOption) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function getInitialLanguage(): LanguageOption {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === "bn" || saved === "en") return saved;
  } catch {
    // ignore
  }
  return "en";
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<LanguageOption>(
    getInitialLanguage
  );

  useEffect(() => {
    document.documentElement.lang = language;
    try {
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // ignore
    }
  }, [language]);

  const setLanguage = useCallback((lang: LanguageOption) => {
    setLanguageState(lang);
  }, []);

  const t = useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      const value =
        getNestedValue(dictionaries[language], key) ??
        getNestedValue(dictionaries.en, key) ??
        key;
      return interpolate(value, params);
    },
    [language]
  );

  const value = useMemo(
    () => ({ language, setLanguage, t }),
    [language, setLanguage, t]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation() {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    throw new Error("useTranslation must be used within I18nProvider");
  }
  return ctx;
}
