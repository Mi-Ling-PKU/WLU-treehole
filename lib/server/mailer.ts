import nodemailer from "nodemailer";
import { Errors } from "./errors";

type VerificationMail = {
  to: string;
  code: string;
  expiresInMinutes: number;
  language?: "zh" | "en";
  subject?: string;
  text?: string;
};

const outbox: VerificationMail[] = [];

export function getMailOutboxForTests() {
  return outbox;
}

export function clearMailOutboxForTests() {
  outbox.length = 0;
}

function deliveryMode() {
  const configured = process.env.EMAIL_DELIVERY;
  if (configured === "smtp" || configured === "console") {
    return configured;
  }
  return process.env.NODE_ENV === "production" ? "smtp" : "console";
}

export async function sendVerificationMail({ to, code, expiresInMinutes, language = "zh" }: VerificationMail) {
  const mode = deliveryMode();
  const english = language === "en";
  const subject = english ? "W-da treehole (W大树洞) verification code" : "W大树洞邮箱验证码";
  const text = english
    ? [
        "Hello,",
        "",
        `Your verification code for W-da treehole (W大树洞) is: ${code}`,
        `This code expires in ${expiresInMinutes} minutes and can only be used once.`,
        "If you did not request this, you can safely ignore this email.",
        "",
        "This message was sent automatically. Please do not reply."
      ].join("\n")
    : [
        "你好，",
        "",
        `你正在注册 W大树洞 账号，本次邮箱验证码是：${code}`,
        `验证码 ${expiresInMinutes} 分钟内有效，只能使用一次。`,
        "如果不是你本人操作，请忽略这封邮件。",
        "",
        "此邮件由系统自动发送，请勿直接回复。"
      ].join("\n");

  if (mode === "console") {
    outbox.push({ to, code, expiresInMinutes, language, subject, text });
    // Development/preview fallback. Production deployments should use SMTP.
    console.info(`[treehole] email verification code for ${to}: ${code} (valid for ${expiresInMinutes} minutes)`);
    return;
  }

  const host = process.env.SMTP_HOST;
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.MAIL_FROM;

  if (!host || !from || !Number.isFinite(port)) {
    throw Errors.mailNotConfigured();
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true" || port === 465,
      auth: user ? { user, pass: pass || "" } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000
    });
    await transporter.sendMail({
      from,
      to,
      subject,
      text
    });
    outbox.push({ to, code, expiresInMinutes, language, subject, text });
  } catch (error) {
    if (error instanceof Error && error.name === "AppError") {
      throw error;
    }
    console.error("[treehole] failed to send verification email:", error instanceof Error ? error.message : "unknown error");
    throw Errors.mailNotConfigured();
  }
}
