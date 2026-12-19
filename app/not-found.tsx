"use client";

import Link from "next/link";
import { ContactDeveloper } from "@/components/ContactDeveloper";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useLanguage } from "@/lib/i18n";

export default function NotFound() {
  const { t } = useLanguage();

  return (
    <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
      <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
        <p className="text-4xl font-semibold tracking-tight text-ink/25">404</p>
        <h1 className="mt-2 text-xl font-semibold text-ink">{t("页面不存在")}</h1>
        <Link
          href="/"
          scroll={false}
          className="mt-5 inline-flex w-full items-center justify-center rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90"
        >
          {t("返回广场")}
        </Link>
        <LanguageSwitch className="mt-5 border-t border-ink/10 pt-4" />
        <ContactDeveloper className="mt-2" />
      </section>
    </main>
  );
}
