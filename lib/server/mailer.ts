import nodemailer from "nodemailer";
import { Errors } from "./errors";

export type MailKind = "register" | "reverify" | "reset";

type MailRecord = {
  to: string;
  code: string;
  expiresInMinutes: number;
  language: "zh" | "en";
  kind: MailKind;
  subject: string;
  text: string;
};

const outbox: MailRecord[] = [];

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

function composeMail(kind: MailKind, code: string, expiresInMinutes: number, language: "zh" | "en") {
  const english = language === "en";
  const brand = english ? "W-da treehole (W大树洞)" : "W大树洞";
  if (kind === "reset") {
    return english
      ? {
          subject: `${brand} password reset code`,
          text: [
            "Hello,",
            "",
            `Your password reset code for W-da treehole (W大树洞) is: ${code}`,
            `This code expires in ${expiresInMinutes} minutes and can only be used once.`,
            "If you did not request a password reset, you can ignore this email. Your password will remain unchanged.",
            "",
            "This message was sent automatically. Please do not reply."
          ].join("\n")
        }
      : {
          subject: `${brand}密码重置验证码`,
          text: [
            "你好，",
            "",
            `你正在重置 W大树洞 账号密码，本次验证码是：${code}`,
            `验证码 ${expiresInMinutes} 分钟内有效，只能使用一次。`,
            "如果不是你本人操作，请忽略这封邮件，你的密码不会被修改。",
            "",
            "此邮件由系统自动发送，请勿直接回复。"
          ].join("\n")
        };
  }
  if (kind === "reverify") {
    return english
      ? {
          subject: `${brand} email re-verification code`,
          text: [
            "Hello,",
            "",
            `Your email re-verification code for W-da treehole (W大树洞) is: ${code}`,
            `This code expires in ${expiresInMinutes} minutes and can only be used once.`,
            "We ask users to re-verify their email every three months to keep their account secure.",
            "If you did not request this, you can ignore this email.",
            "",
            "This message was sent automatically. Please do not reply."
          ].join("\n")
        }
      : {
          subject: `${brand}邮箱重新验证码`,
          text: [
            "你好，",
            "",
            `你正在重新验证 W大树洞 账号邮箱，本次验证码是：${code}`,
            `验证码 ${expiresInMinutes} 分钟内有效，只能使用一次。`,
            "为了保障账号安全，我们每 3 个月会要求重新验证一次邮箱。",
            "如果不是你本人操作，请忽略这封邮件。",
            "",
            "此邮件由系统自动发送，请勿直接回复。"
          ].join("\n")
        };
  }
  return english
    ? {
        subject: `${brand} verification code`,
        text: [
          "Hello,",
          "",
          `Your verification code for W-da treehole (W大树洞) is: ${code}`,
          `This code expires in ${expiresInMinutes} minutes and can only be used once.`,
          "If you did not request this, you can safely ignore this email.",
          "",
          "This message was sent automatically. Please do not reply."
        ].join("\n")
      }
    : {
        subject: `${brand}邮箱验证码`,
        text: [
          "你好，",
          "",
          `你正在注册 W大树洞 账号，本次邮箱验证码是：${code}`,
          `验证码 ${expiresInMinutes} 分钟内有效，只能使用一次。`,
          "如果不是你本人操作，请忽略这封邮件。",
          "",
          "此邮件由系统自动发送，请勿直接回复。"
        ].join("\n")
      };
}

async function deliverMail(kind: MailKind, to: string, code: string, expiresInMinutes: number, language: "zh" | "en") {
  const { subject, text } = composeMail(kind, code, expiresInMinutes, language);
  const record: MailRecord = { to, code, expiresInMinutes, language, kind, subject, text };
  if (deliveryMode() === "console") {
    outbox.push(record);
    console.info(`[treehole] ${kind} code for ${to}: ${code} (valid for ${expiresInMinutes} minutes)`);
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
    await transporter.sendMail({ from, to, subject, text });
    outbox.push(record);
  } catch (error) {
    console.error("[treehole] failed to send email:", error instanceof Error ? error.message : "unknown error");
    throw Errors.mailNotConfigured();
  }
}

export function sendVerificationMail(input: { to: string; code: string; expiresInMinutes: number; language?: "zh" | "en" }) {
  return deliverMail("register", input.to, input.code, input.expiresInMinutes, input.language ?? "zh");
}

export function sendReverificationMail(input: { to: string; code: string; expiresInMinutes: number; language?: "zh" | "en" }) {
  return deliverMail("reverify", input.to, input.code, input.expiresInMinutes, input.language ?? "zh");
}

export function sendPasswordResetMail(input: { to: string; code: string; expiresInMinutes: number; language?: "zh" | "en" }) {
  return deliverMail("reset", input.to, input.code, input.expiresInMinutes, input.language ?? "zh");
}
