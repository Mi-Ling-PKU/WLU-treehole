"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ContactDeveloper } from "@/components/ContactDeveloper";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useLanguage } from "@/lib/i18n";
import { NoticeParagraph } from "@/components/NoticeParagraph";
import { getUserNotice } from "@/lib/user-notice";

export default function NoticePage() {
  const { lang, t } = useLanguage();
  const notice = getUserNotice(lang);

  return (
    <main className="mx-auto max-w-lg px-4 py-4 sm:px-6">
      <Link href="/" scroll={false} className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-overlay/75 hover:bg-overlay/10 hover:text-overlay">
        <ArrowLeft size={16} aria-hidden="true" />
        {t("返回广场")}
      </Link>

      <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
        <h1 className="text-xl font-semibold text-ink">{notice.title}</h1>
        <div className="mt-5 space-y-5 text-sm leading-6 text-ink/70">
          {notice.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="mb-1.5 text-sm font-semibold text-ink">{section.heading}</h2>
              <div className="space-y-2.5">
                {section.paragraphs.map((paragraph) => (
                  <NoticeParagraph key={paragraph} text={paragraph} />
                ))}
              </div>
            </section>
          ))}
        </div>
        <div className="mt-6 border-t border-ink/10 pt-4">
          <LanguageSwitch />
          <ContactDeveloper className="mt-2" />
        </div>
      </section>
    </main>
  );
}
