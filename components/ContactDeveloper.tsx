"use client";

import { useState } from "react";
import { Mail } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { CONTACT_EMAIL } from "@/lib/site-config";

export function ContactDeveloper({ className = "" }: { className?: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-ink/55 ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 text-ink/55 transition-colors hover:text-ink"
      >
        <Mail size={13} aria-hidden="true" />
        {t("联系开发者")}
      </button>
      {open ? (
        <a href={`mailto:${CONTACT_EMAIL}`} className="break-all font-medium text-moss hover:underline">
          {CONTACT_EMAIL}
        </a>
      ) : null}
    </div>
  );
}
