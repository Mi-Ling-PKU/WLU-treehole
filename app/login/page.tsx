"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, KeyRound, LogIn, MailCheck, UserPlus } from "lucide-react";
import type { AuthUser } from "@/lib/auth-types";
import { setAuthUser } from "@/lib/auth-client";
import { postJson } from "@/lib/api";

type Mode = "login" | "signup";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [verificationEmail, setVerificationEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const verifying = mode === "signup" && verificationEmail !== null;

  function switchMode(nextMode: Mode) {
    setMode(nextMode);
    setVerificationEmail(null);
    setCode("");
    setStatus(null);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setStatus(null);

    try {
      if (mode === "login") {
        const result = await postJson<{ user: AuthUser }>("/api/auth/login", { email, password });
        setAuthUser(result.user);
        router.push("/");
        router.refresh();
      } else if (verificationEmail === null) {
        await postJson("/api/auth/register", { email, password });
        setVerificationEmail(email.trim().toLowerCase());
        setStatus("验证码已发送到你的西湖大学邮箱，请在 10 分钟内输入 6 位验证码。");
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
      setStatus(error instanceof Error ? error.message : "暂时无法完成操作，请稍后再试。");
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
      await postJson("/api/auth/resend-verification", { email: verificationEmail });
      setStatus("如果该邮箱仍在等待验证，新的验证码已经发送，请留意收件箱和垃圾邮件。");
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "暂时无法发送验证码，请稍后再试。");
    } finally {
      setSubmitting(false);
    }
  }

  function changeVerificationEmail() {
    setVerificationEmail(null);
    setCode("");
    setStatus(null);
  }

  return (
    <main className="mx-auto max-w-md px-4 py-4 sm:px-6">
      <Link href="/" className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-white/80 hover:bg-white/10 hover:text-white">
        <ArrowLeft size={16} aria-hidden="true" />
        返回广场
      </Link>

      <section className="rounded-md border border-ink/10 bg-panel/90 p-6 shadow-soft">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-ink">{verifying ? "验证校内邮箱" : mode === "login" ? "登录" : "注册"}</h1>
          <p className="mt-2 text-sm leading-6 text-ink/60">
            {verifying
              ? `验证码已发送到 ${verificationEmail}，输入邮件中的 6 位数字完成注册。`
              : "仅限使用西湖大学官方邮箱（@westlake.edu.cn）注册。账号只用于保存参与状态，公开页面不会显示邮箱。"}
          </p>
        </div>

        {verifying ? null : (
          <div className="mb-5 grid grid-cols-2 rounded-md bg-ink/8 p-1 dark:bg-white/8">
            <button
              type="button"
              onClick={() => switchMode("login")}
              className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "login" ? "bg-panel text-ink shadow-sm" : "text-ink/60 hover:bg-panel/60"}`}
            >
              登录
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "signup" ? "bg-panel text-ink shadow-sm" : "text-ink/60 hover:bg-panel/60"}`}
            >
              注册
            </button>
          </div>
        )}

        <form onSubmit={submit} className="space-y-4">
          {verifying ? (
            <>
              <div>
                <label htmlFor="code" className="text-sm font-medium text-ink">
                  邮箱验证码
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
                  placeholder="6 位数字"
                  className="focus-ring mt-2 w-full rounded-md border border-ink/15 bg-paper px-3 py-2 tracking-[0.35em]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-white hover:bg-moss/90 disabled:opacity-50"
              >
                <MailCheck size={16} aria-hidden="true" />
                {submitting ? "正在验证..." : "验证并完成注册"}
              </button>
              <div className="flex items-center justify-between gap-3 text-sm">
                <button type="button" onClick={resendCode} disabled={submitting} className="font-medium text-moss hover:underline disabled:opacity-50">
                  重新发送验证码
                </button>
                <button type="button" onClick={changeVerificationEmail} disabled={submitting} className="text-ink/60 hover:text-ink hover:underline disabled:opacity-50">
                  更换邮箱
                </button>
              </div>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="email" className="text-sm font-medium text-ink">
                  西湖大学邮箱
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
                <label htmlFor="password" className="text-sm font-medium text-ink">
                  密码
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  required
                  minLength={8}
                  maxLength={128}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === "signup" ? "至少 8 位" : undefined}
                  className="focus-ring mt-2 w-full rounded-md border border-ink/15 bg-paper px-3 py-2"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-white hover:bg-moss/90 disabled:opacity-50"
              >
                {mode === "login" ? <LogIn size={16} aria-hidden="true" /> : <UserPlus size={16} aria-hidden="true" />}
                {submitting ? "正在提交..." : mode === "login" ? "登录" : "注册并发送验证码"}
              </button>
              {mode === "signup" ? (
                <p className="flex items-start gap-2 text-xs leading-5 text-ink/55">
                  <KeyRound size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                  注册后需要输入发送到校内邮箱的验证码，验证成功才会创建账号。
                </p>
              ) : null}
            </>
          )}
        </form>

        {status ? <p className="mt-4 rounded-md bg-mist p-3 text-sm text-ink/65" role="status">{status}</p> : null}
      </section>
    </main>
  );
}
