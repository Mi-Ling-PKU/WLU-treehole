"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getStoredLanguage, LANGUAGE_STORAGE_KEY, translate, type Language } from "@/lib/i18n-core";

type LanguageContextValue = {
  lang: Language;
  setLanguage: (language: Language) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  locale: string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Language>("zh");

  useEffect(() => {
    setLang(getStoredLanguage());
  }, []);

  useEffect(() => {
    const title = lang === "en" ? "W-da treehole (W大树洞)" : "W大树洞";
    document.documentElement.lang = lang === "en" ? "en" : "zh-CN";
    document.title = title;
    // Next.js metadata can re-apply the static title right after hydration/navigation.
    const timer = window.setTimeout(() => {
      document.title = title;
    }, 120);
    return () => window.clearTimeout(timer);
  }, [lang]);

  const setLanguage = useCallback((language: Language) => {
    setLang(language);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
      // Ignore storage failures (private mode / disabled storage).
    }
  }, []);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translate(lang, key, vars),
    [lang]
  );

  return (
    <LanguageContext.Provider value={{ lang, setLanguage, t, locale: lang === "en" ? "en-US" : "zh-CN" }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error("useLanguage must be used inside LanguageProvider");
  }
  return context;
}
