"use client";

import { useLanguage } from "@/lib/i18n";

export function LanguageSwitch({ onChange, className = "" }: { onChange?: () => void; className?: string }) {
  const { lang, setLanguage, t } = useLanguage();

  function choose(nextLanguage: "zh" | "en") {
    setLanguage(nextLanguage);
    onChange?.();
  }

  return (
    <div className={`flex items-center justify-between gap-3 text-xs text-ink/55 ${className}`}>
      <span>{t("语言/Language")}</span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => choose("zh")}
          className={lang === "zh" ? "font-semibold text-moss" : "text-ink/45 hover:text-ink"}
          aria-pressed={lang === "zh"}
        >
          中文
        </button>
        <span className="text-ink/20">/</span>
        <button
          type="button"
          onClick={() => choose("en")}
          className={lang === "en" ? "font-semibold text-moss" : "text-ink/45 hover:text-ink"}
          aria-pressed={lang === "en"}
        >
          English
        </button>
      </div>
    </div>
  );
}
