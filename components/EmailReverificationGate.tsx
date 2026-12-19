"use client";

import { useState } from "react";
import { MailCheck, Send } from "lucide-react";
import { ContactDeveloper } from "@/components/ContactDeveloper";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import type { AuthUser } from "@/lib/auth-types";
import { setAuthUser, signOut } from "@/lib/auth-client";
import { postJson } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";

export function EmailReverificationGate({ user }: { user: AuthUser }) {
  const { t } = useLanguage();
  const firstVerification = user.needsEmailVerification;
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function sendCode() {
    setBusy(true);
    setStatus(null);
    try {
      await postJson("/api/auth/reverify/request", {});
      setSent(true);
      setStatus(t("验证码已发送至 {email}", { email: user.email }));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("暂时无法完成操作，请稍后再试。"));
    } finally {
      setBusy(false);
    }
  }

  async function confirm(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setStatus(null);
    try {
      const result = await postJson<{ user: AuthUser }>("/api/auth/reverify/confirm", { code });
      setAuthUser(result.user);
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("暂时无法完成操作，请稍后再试。"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-8 sm:px-6">
      <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
        <h1 className="text-xl font-semibold text-ink">{firstVerification ? t("验证邮箱") : t("重新验证邮箱")}</h1>
        <p className="mt-2 text-sm leading-6 text-ink/60">
          {firstVerification
            ? t("完成邮箱验证后即可进入 W大树洞。")
            : t("为了保障账号安全，每 3 个月需要重新验证一次邮箱。")}
        </p>
        <p className="mt-3 text-sm font-medium text-ink">{user.email}</p>

        {sent ? (
          <form onSubmit={confirm} className="mt-5 space-y-4">
            <div>
              <label htmlFor="reverify-code" className="text-sm font-medium text-ink">
                {t("验证码")}
              </label>
              <input
                id="reverify-code"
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
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90 disabled:opacity-50"
            >
              <MailCheck size={16} aria-hidden="true" />
              {busy ? t("验证中...") : t("验证并继续")}
            </button>
            <div className="text-center">
              <button type="button" onClick={sendCode} disabled={busy} className="text-sm font-medium text-moss hover:underline disabled:opacity-50">
                {t("重新发送")}
              </button>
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

        <div className="mt-5 border-t border-ink/10 pt-4 text-center">
          <button type="button" onClick={() => void signOut()} className="text-xs text-ink/45 hover:text-ink hover:underline">
            {t("退出")}
          </button>
        </div>
        <LanguageSwitch className="mt-4 border-t border-ink/10 pt-4" onChange={() => setStatus(null)} />
        <ContactDeveloper className="mt-2" />
      </section>
    </main>
  );
}
