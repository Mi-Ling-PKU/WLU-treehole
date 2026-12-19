"use client";

import Link from "next/link";
import { ContactDeveloper } from "@/components/ContactDeveloper";
import { EmailReverificationGate } from "@/components/EmailReverificationGate";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { useLanguage } from "@/lib/i18n";
import { useAuthUser } from "@/lib/use-auth";

export function AuthGate({ children }: {
  children: React.ReactNode;
  requireAuth?: boolean;
}) {
  const { user, loading } = useAuthUser();
  const { t } = useLanguage();

  if (loading) {
    return (
      <main className="mx-auto max-w-md px-4 py-4 sm:px-6">
        <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
          <p className="text-sm text-ink/60">{t("加载中...")}</p>
          <LanguageSwitch className="mt-5 border-t border-ink/10 pt-4" />
          <ContactDeveloper className="mt-2" />
        </section>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="mx-auto max-w-md px-4 py-4 sm:px-6">
        <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
          <h1 className="text-xl font-semibold text-ink">{t("登录后继续")}</h1>
          <Link
            href="/login"
            className="mt-5 inline-flex rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90"
          >
            {t("登录 / 注册")}
          </Link>
          <LanguageSwitch className="mt-5 border-t border-ink/10 pt-4" />
          <ContactDeveloper className="mt-2" />
        </section>
      </main>
    );
  }

  if (user.needsEmailVerification || user.needsEmailReverification) {
    return <EmailReverificationGate user={user} />;
  }

  return (
    <>
      {children}
    </>
  );
}
