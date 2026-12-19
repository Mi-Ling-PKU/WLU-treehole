"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, ArrowRight, LogIn, MailCheck, UserPlus } from "lucide-react";
import type { AuthUser } from "@/lib/auth-types";
import { ContactDeveloper } from "@/components/ContactDeveloper";
import { LanguageSwitch } from "@/components/LanguageSwitch";
import { setAuthUser } from "@/lib/auth-client";
import { postJson } from "@/lib/api";
import { useLanguage } from "@/lib/i18n";
import { getUserNotice } from "@/lib/user-notice";

type Mode = "login" | "signup" | "forgot";

export default function LoginPage() {
  const router = useRouter();
  const { lang, t } = useLanguage();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [forgotSent, setForgotSent] = useState(false);
  const [signupStep, setSignupStep] = useState<"form" | "notice">("form");
  const [agreed, setAgreed] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const verifying = mode === "signup" && verificationEmail !== null;
  const showingNotice = mode === "signup" && !verifying && signupStep === "notice";
  const notice = getUserNotice(lang);

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setVerificationEmail(null);
    setForgotSent(false);
    setSignupStep("form");
    setAgreed(false);
    setCode("");
    setStatus(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (mode === "signup" && verificationEmail === null && signupStep === "form") {
      setSignupStep("notice");
      setAgreed(false);
      setStatus(null);
      return;
    }
    if (showingNotice && !agreed) {
      return;
    }

    setSubmitting(true);
    setStatus(null);

    try {
      if (mode === "login") {
        const result = await postJson<{ user: AuthUser }>("/api/auth/login", { email, password });
        setAuthUser(result.user);
        router.push("/");
        router.refresh();
      } else if (mode === "forgot") {
        if (!forgotSent) {
          await postJson("/api/auth/forgot-password", { email, language: lang });
          setForgotSent(true);
          setCode("");
          setStatus(t("如果该邮箱已注册，验证码已发送。"));
        } else {
          await postJson("/api/auth/reset-password", { email, code, password });
          setMode("login");
          setForgotSent(false);
          setPassword("");
          setCode("");
          setStatus(t("密码已重置，请使用新密码登录。"));
        }
      } else if (verificationEmail === null) {
        await postJson("/api/auth/register", { email, password, language: lang });
        setVerificationEmail(email.trim().toLowerCase());
        setSignupStep("form");
        setAgreed(false);
        setStatus(t("验证码已发送，10 分钟内有效。"));
      } else {
        const result = await postJson<{ user: AuthUser }>("/api/auth/verify-email", {
          email: verificationEmail,
          code
        });
        setAuthUser(result.user);
        router.push("/");
        router.refresh();
      }
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("暂时无法完成操作，请稍后再试。"));
    } finally {
      setSubmitting(false);
    }
  }

  async function resendCode() {
    if (!verificationEmail) {
      return;
    }
    setSubmitting(true);
    setStatus(null);
    try {
      await postJson("/api/auth/resend-verification", { email: verificationEmail, language: lang });
      setStatus(t("如果该邮箱等待验证，新的验证码已发送。"));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("暂时无法发送验证码，请稍后再试。"));
    } finally {
      setSubmitting(false);
    }
  }

  async function resendResetCode() {
    setSubmitting(true);
    setStatus(null);
    try {
      await postJson("/api/auth/forgot-password", { email, language: lang });
      setStatus(t("如果该邮箱已注册，验证码已发送。"));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : t("暂时无法发送验证码，请稍后再试。"));
    } finally {
      setSubmitting(false);
    }
  }

  function openForgotPassword() {
    setMode("forgot");
    setForgotSent(false);
    setCode("");
    setPassword("");
    setStatus(null);
  }

  function changeVerificationEmail() {
    setVerificationEmail(null);
    setCode("");
    setStatus(null);
  }

  return (
    <main className={`mx-auto ${showingNotice ? "max-w-lg" : "max-w-md"} px-4 py-4 sm:px-6`}>
      <Link href="/" scroll={false} className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-ink/70 hover:bg-mist hover:text-ink">
        <ArrowLeft size={16} aria-hidden="true" />
        {t("返回广场")}
      </Link>

      <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-ink">{showingNotice ? notice.title : verifying ? t("验证邮箱") : mode === "forgot" ? t("重置密码") : mode === "login" ? t("登录") : t("注册")}</h1>
          {showingNotice ? null : (
            <p className="mt-1 text-sm text-ink/55">
              {mode === "forgot"
                ? forgotSent
                  ? t("如果该邮箱已注册，验证码已发送。")
                  : t("输入注册邮箱，我们会发送验证码。")
                : verifying
                  ? t("验证码已发送至 {email}", { email: verificationEmail ?? "" })
                  : t("仅限 @westlake.edu.cn 邮箱，邮箱不会公开。")}
            </p>
          )}
        </div>

        {verifying || showingNotice || mode === "forgot" ? null : (
          <div className="mb-5 grid grid-cols-2 rounded-md bg-ink/8 p-1 dark:bg-white/8">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "login" ? "bg-panel text-ink shadow-sm" : "text-ink/60 hover:bg-panel/60"}`}
            >
              {t("登录")}
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "signup" ? "bg-panel text-ink shadow-sm" : "text-ink/60 hover:bg-panel/60"}`}
            >
              {t("注册")}
            </button>
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          {showingNotice ? (
            <>
              <div className="space-y-5 text-sm leading-6 text-ink/70">
                {notice.sections.map((section) => (
                  <section key={section.heading}>
                    <h2 className="mb-1.5 text-sm font-semibold text-ink">{section.heading}</h2>
                    <div className="space-y-2.5">
                      {section.paragraphs.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
              <label htmlFor="notice-agree" className="flex cursor-pointer items-start gap-2.5 border-t border-ink/10 pt-4 text-sm leading-5 text-ink/75">
                <input
                  id="notice-agree"
                  type="checkbox"
                  checked={agreed}
                  onChange={(event) => setAgreed(event.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-moss"
                />
                <span>{t("我已阅读并同意上述用户须知")}</span>
              </label>
              <button
                type="submit"
                disabled={!agreed || submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <UserPlus size={16} aria-hidden="true" />
                {submitting ? t("提交中...") : t("注册")}
              </button>
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => {
                    setSignupStep("form");
                    setStatus(null);
                  }}
                  disabled={submitting}
                  className="text-xs text-ink/45 hover:text-ink hover:underline disabled:opacity-50"
                >
                  {t("返回修改")}
                </button>
              </div>
            </>
          ) : mode === "forgot" ? (
            <>
              <div>
                <label htmlFor="reset-email" className="text-sm font-medium text-ink">
                  {t("邮箱")}
                </label>
                <input
                  id="reset-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (forgotSent) {
                      setForgotSent(false);
                      setCode("");
                      setPassword("");
                    }
                  }}
                  placeholder="name@westlake.edu.cn"
                  className="focus-ring mt-2 w-full rounded-md border border-ink/15 bg-paper px-3 py-2"
                />
              </div>
              {forgotSent ? (
                <>
                  <div>
                    <label htmlFor="reset-code" className="text-sm font-medium text-ink">
                      {t("验证码")}
                    </label>
                    <input
                      id="reset-code"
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
                    <label htmlFor="reset-password" className="text-sm font-medium text-ink">
                      {t("新密码")}
                    </label>
                    <input
                      id="reset-password"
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
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90 disabled:opacity-50"
                  >
                    <MailCheck size={16} aria-hidden="true" />
                    {submitting ? t("重置中...") : t("重置密码")}
                  </button>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <button type="button" onClick={resendResetCode} disabled={submitting} className="font-medium text-moss hover:underline disabled:opacity-50">
                      {t("重新发送")}
                    </button>
                    <button type="button" onClick={() => switchMode("login")} disabled={submitting} className="text-ink/60 hover:text-ink hover:underline disabled:opacity-50">
                      {t("返回登录")}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90 disabled:opacity-50"
                  >
                    <MailCheck size={16} aria-hidden="true" />
                    {submitting ? t("发送中...") : t("发送验证码")}
                  </button>
                  <div className="text-center">
                    <button type="button" onClick={() => switchMode("login")} className="text-xs text-ink/45 hover:text-ink hover:underline">
                      {t("返回登录")}
                    </button>
                  </div>
                </>
              )}
            </>
          ) : verifying ? (
            <>
              <div>
                <label htmlFor="code" className="text-sm font-medium text-ink">
                  {t("验证码")}
                </label>
                <input
                  id="code"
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
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90 disabled:opacity-50"
              >
                <MailCheck size={16} aria-hidden="true" />
                {submitting ? t("验证中...") : t("验证")}
              </button>
              <div className="flex items-center justify-between gap-3 text-sm">
                <button type="button" onClick={resendCode} disabled={submitting} className="font-medium text-moss hover:underline disabled:opacity-50">
                  {t("重新发送")}
                </button>
                <button type="button" onClick={changeVerificationEmail} disabled={submitting} className="text-ink/60 hover:text-ink hover:underline disabled:opacity-50">
                  {t("更换邮箱")}
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="email" className="text-sm font-medium text-ink">
                  {t("邮箱")}
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="name@westlake.edu.cn"
                  className="focus-ring mt-2 w-full rounded-md border border-ink/15 bg-paper px-3 py-2"
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="password" className="text-sm font-medium text-ink">
                    {t("密码")}
                  </label>
                  {mode === "login" ? (
                    <button type="button" onClick={openForgotPassword} className="text-xs text-ink/45 hover:text-moss hover:underline">
                      {t("忘记密码？")}
                    </button>
                  ) : null}
                </div>
                <input
                  id="password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "signup" ? t("至少 8 位") : undefined}
                  className="focus-ring mt-2 w-full rounded-md border border-ink/15 bg-paper px-3 py-2"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90 disabled:opacity-50"
              >
                {mode === "login" ? <LogIn size={16} aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}
                {submitting ? t("提交中...") : mode === "login" ? t("登录") : t("继续")}
              </button>
            </>
          )}
        </form>

        {status ? <p className="mt-4 rounded-md bg-mist p-3 text-sm text-ink/65" role="status">{status}</p> : null}

        <LanguageSwitch className="mt-5 border-t border-ink/10 pt-4" onChange={() => setStatus(null)} />
        <ContactDeveloper className="mt-2" />
      </section>
    </main>
  );
}
