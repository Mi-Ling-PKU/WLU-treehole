"use client";

import Link from "next/link";
import { useState } from "react";
import { MailCheck, Send, ShieldCheck } from "lucide-react";
import { ContactDeveloper } from "@/components/ContactDeveloper";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { postJson } from "@/lib/api";
import { setAuthUser } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";
import { useAuthUser } from "@/lib/use-auth";

export default function ResetPasswordPage() {
  const { lang, t } = useLanguage();
  const { user, loading } = useAuthUser();
  const [sent, setSent] = useState(false);
  const [done, setDone] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    if (!user) {
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      await postJson("/api/auth/forgot-password", { email: user.email, language: lang });
      setSent(true);
      setStatus(t("验证码已发送至 {email}", { email: user.email }));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("暂时无法发送验证码，请稍后再试。"));
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) {
      return;
    }
    setBusy(true);
    setStatus(null);
    try {
      await postJson("/api/auth/reset-password", { email: user.email, code, password });
      setDone(true);
      setPassword("");
      setCode("");
      setAuthUser(null);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("暂时无法完成操作，请稍后再试。"));
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    return (
      <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
        <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
          <ShieldCheck size={24} className="text-moss" aria-hidden="true" />
          <h1 className="mt-3 text-xl font-semibold text-ink">{t("密码已重置，请重新登录。")}</h1>
          <Link
            href="/login"
            className="mt-5 inline-flex w-full items-center justify-center rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90"
          >
            {t("返回登录")}
          </Link>
          <LanguageSwitch className="mt-5 border-t border-ink/10 pt-4" />
          <ContactDeveloper className="mt-2" />
        </section>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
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
      <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
        <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
          <h1 className="text-xl font-semibold text-ink">{t("登录后继续")}</h1>
          <Link href="/login" className="mt-5 inline-flex rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90">
            {t("登录")}
          </Link>
          <LanguageSwitch className="mt-5 border-t border-ink/10 pt-4" />
          <ContactDeveloper className="mt-2" />
        </section>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
      <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
        <h1 className="text-xl font-semibold text-ink">{t("重置密码")}</h1>
        <p className="mt-2 text-sm text-ink/60">{t("我们将向 {email} 发送验证码。", { email: user.email })}</p>

        {sent ? (
          <form onSubmit={resetPassword} className="mt-5 space-y-4">
            <div>
              <label htmlFor="account-reset-code" className="text-sm font-medium text-ink">
                {t("验证码")}
              </label>
              <input
                id="account-reset-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
                pattern="\d{6}"
                maxLength={6}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder={t("6 位数字")}
                className="focus-ring mt-2 w-full rounded-md border border-ink/15 bg-paper px-3 py-2 tracking-[0.35em]"
              />
            </div>
            <div>
              <label htmlFor="account-reset-password" className="text-sm font-medium text-ink">
                {t("新密码")}
              </label>
              <input
                id="account-reset-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                maxLength={128}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t("至少 8 位")}
                className="focus-ring mt-2 w-full rounded-md border border-ink/15 bg-paper px-3 py-2"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90 disabled:opacity-50"
            >
              <MailCheck size={16} aria-hidden="true" />
              {busy ? t("重置中...") : t("重置密码")}
            </button>
            <div className="flex items-center justify-between gap-3 text-sm">
              <button type="button" onClick={sendCode} disabled={busy} className="font-medium text-moss hover:underline disabled:opacity-50">
                {t("重新发送")}
              </button>
              <Link href="/" scroll={false} className="text-ink/60 hover:text-ink hover:underline">
                {t("返回广场")}
              </Link>
            </div>
          </form>
        ) : (
          <button
            type="button"
            onClick={sendCode}
            disabled={busy}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90 disabled:opacity-50"
          >
            <Send size={15} aria-hidden="true" />
            {busy ? t("发送中...") : t("发送验证码")}
          </button>
        )}

        {status ? <p className="mt-4 rounded-md bg-mist p-3 text-sm text-ink/65" role="status">{status}</p> : null}

        {!sent ? (
          <div className="mt-5 border-t border-ink/10 pt-4 text-center text-sm">
            <Link href="/" scroll={false} className="text-ink/60 hover:text-ink hover:underline">
              {t("返回广场")}
            </Link>
          </div>
        ) : null}
        <LanguageSwitch className="mt-5 border-t border-ink/10 pt-4" onChange={() => setStatus(null)} />
        <ContactDeveloper className="mt-2" />
      </section>
    </main>
  );
}
