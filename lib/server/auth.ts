import crypto from "node:crypto";
import type { AuthUser } from "@/lib/auth-types";
import { addDaysIso, getDb, isUniqueConstraintError, nowIso, transaction } from "./db";
import { Errors } from "./errors";
import { sendPasswordResetMail, sendReverificationMail, sendVerificationMail } from "./mailer";
import { consumeRateLimit } from "./rate-limit";

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;
const SCRYPT_OPTIONS = { N: SCRYPT_N, r: SCRYPT_R, p: SCRYPT_P, maxmem: 64 * 1024 * 1024 };

function scryptAsync(password: crypto.BinaryLike, salt: crypto.BinaryLike, keylen: number, options: crypto.ScryptOptions): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (error, derivedKey) => {
      if (error) {
        reject(error);
      } else {
        resolve(derivedKey);
      }
    });
  });
}

export const SESSION_COOKIE = "treehole_session";
export const SESSION_TTL_DAYS = 30;
export const VERIFICATION_CODE_TTL_MINUTES = 10;
export const EMAIL_REVERIFICATION_DAYS = 90;
const MAX_VERIFICATION_ATTEMPTS = 5;

type UserRow = {
  id: string;
  email: string;
  password_hash: string;
  language: string;
  email_verified_at: string | null;
  created_at: string;
  deleted_at: string | null;
};

let fallbackVerificationSecret: string | null = null;

function verificationSecret() {
  const configured = process.env.APP_SECRET;
  if (configured && configured.length >= 16) {
    return configured;
  }
  if (process.env.NODE_ENV === "production") {
    if (!fallbackVerificationSecret) {
      console.warn("[treehole] APP_SECRET is not configured; using an ephemeral secret. Pending verification codes will not survive a restart.");
      fallbackVerificationSecret = crypto.randomBytes(32).toString("hex");
    }
    return fallbackVerificationSecret;
  }
  return "treehole-development-only-secret";
}

export function allowedEmailDomains() {
  return (process.env.ALLOWED_EMAIL_DOMAINS || "westlake.edu.cn")
    .split(",")
    .map((domain) => domain.trim().toLowerCase())
    .filter((domain) => /^[a-z0-9.-]+$/.test(domain));
}

export function normalizeAndValidateEmail(input: unknown) {
  if (typeof input !== "string") {
    throw Errors.invalidEmail();
  }
  const email = input.trim().toLowerCase();
  if (email.length === 0 || email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
    throw Errors.invalidEmail();
  }
  const local = email.slice(0, email.lastIndexOf("@"));
  const domain = email.slice(email.lastIndexOf("@") + 1);
  if (local.length > 64 || !allowedEmailDomains().includes(domain)) {
    throw Errors.emailDomainNotAllowed();
  }
  return email;
}

export function validatePassword(input: unknown) {
  if (typeof input !== "string" || input.length < 8 || input.length > 128) {
    throw Errors.weakPassword();
  }
  return input;
}

export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const derived = await scryptAsync(password, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS);
  return `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${salt.toString("base64")}$${derived.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string) {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") {
    return false;
  }
  const [, n, r, p, saltB64, hashB64] = parts;
  try {
    const expected = Buffer.from(hashB64, "base64");
    const derived = await scryptAsync(password, Buffer.from(saltB64, "base64"), expected.length, {
      N: Number(n),
      r: Number(r),
      p: Number(p),
      maxmem: 64 * 1024 * 1024
    });
    return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}

// Used only to keep the unknown-account login path expensive too.
const DUMMY_PASSWORD_HASH = `scrypt$${SCRYPT_N}$${SCRYPT_R}$${SCRYPT_P}$${crypto
  .randomBytes(16)
  .toString("base64")}$${crypto.scryptSync("invalid-password-placeholder", "treehole-dummy-salt", SCRYPT_KEYLEN, SCRYPT_OPTIONS).toString("base64")}`;

function hashSessionToken(token: string) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function hashCode(purpose: "verify" | "reset", userId: string, code: string) {
  return crypto.createHmac("sha256", verificationSecret()).update(`${purpose}:${userId}:${code}`).digest("hex");
}

export function needsEmailReverification(row: Pick<UserRow, "email_verified_at">) {
  if (!row.email_verified_at) {
    return false;
  }
  return Date.now() - Date.parse(row.email_verified_at) >= EMAIL_REVERIFICATION_DAYS * 24 * 60 * 60 * 1000;
}

export function toAuthUser(row: UserRow): AuthUser {
  const admin = getDb().prepare("SELECT 1 AS ok FROM admins WHERE user_id = ?").get(row.id);
  return {
    id: row.id,
    email: row.email,
    isAdmin: Boolean(admin),
    needsEmailVerification: !row.email_verified_at,
    needsEmailReverification: needsEmailReverification(row)
  };
}

function maybeGrantAdmin(userId: string, email: string) {
  const admins = (process.env.ADMIN_EMAILS || "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  if (admins.includes(email)) {
    getDb().prepare("INSERT INTO admins(user_id, created_at) VALUES(?, ?) ON CONFLICT(user_id) DO NOTHING").run(userId, nowIso());
  }
}

function normalizeLanguage(value: unknown, fallback: "zh" | "en" = "zh"): "zh" | "en" {
  return value === "en" ? "en" : value === "zh" ? "zh" : fallback;
}

function createSession(userId: string) {
  const token = crypto.randomBytes(32).toString("base64url");
  const now = nowIso();
  getDb()
    .prepare("INSERT INTO sessions(token_hash, user_id, expires_at, created_at) VALUES(?, ?, ?, ?)")
    .run(hashSessionToken(token), userId, addDaysIso(SESSION_TTL_DAYS), now);
  return token;
}

export function destroySession(token: string | undefined | null) {
  if (!token) {
    return;
  }
  getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashSessionToken(token));
}

export function getSessionUser(token: string | undefined | null): AuthUser | null {
  if (!token) {
    return null;
  }
  const tokenHash = hashSessionToken(token);
  const row = getDb()
    .prepare(
      `SELECT users.* FROM sessions
       JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ? AND users.deleted_at IS NULL`
    )
    .get(tokenHash, nowIso()) as UserRow | undefined;
  if (!row) {
    getDb().prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
    return null;
  }
  return toAuthUser(row);
}

function issueVerificationCode(userId: string, email: string) {
  const db = getDb();
  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
  const now = nowIso();
  const expiresAt = new Date(Date.now() + VERIFICATION_CODE_TTL_MINUTES * 60 * 1000).toISOString();
  db.prepare("UPDATE email_verification_codes SET consumed_at = ? WHERE user_id = ? AND consumed_at IS NULL").run(now, userId);
  db.prepare(
    "INSERT INTO email_verification_codes(user_id, code_hash, expires_at, attempts, created_at) VALUES(?, ?, ?, 0, ?)"
  ).run(userId, hashCode("verify", userId, code), expiresAt, now);
  return { code, expiresAt };
}

export async function registerAccount(input: { email: unknown; password: unknown; language?: unknown; clientKey?: string }) {
  const email = normalizeAndValidateEmail(input.email);
  const password = validatePassword(input.password);
  const language = normalizeLanguage(input.language);
  const clientKey = input.clientKey || "local";
  consumeRateLimit(`register:ip:${clientKey}`, 20, 15 * 60 * 1000);
  consumeRateLimit(`register:email:${email}`, 5, 15 * 60 * 1000);

  const db = getDb();
  const existing = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (existing?.email_verified_at) {
    throw Errors.emailTaken();
  }
  const passwordHash = await hashPassword(password);
  let userId: string;
  if (existing) {
    userId = existing.id;
    db.prepare("UPDATE users SET password_hash = ?, language = ?, deleted_at = NULL WHERE id = ?").run(passwordHash, language, userId);
  } else {
    userId = crypto.randomUUID();
    try {
      db.prepare("INSERT INTO users(id, email, password_hash, language, created_at) VALUES(?, ?, ?, ?, ?)").run(userId, email, passwordHash, language, nowIso());
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw Errors.emailTaken();
      }
      throw error;
    }
  }

  const token = createSession(userId);
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRow;
  return { user: toAuthUser(user), token };
}

export async function resendVerificationCode(input: { email: unknown; language?: unknown; clientKey?: string }) {
  const email = normalizeAndValidateEmail(input.email);
  const clientKey = input.clientKey || "local";
  consumeRateLimit(`resend:ip:${clientKey}`, 20, 15 * 60 * 1000);

  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (!user || user.email_verified_at || user.deleted_at) {
    // Do not reveal whether an account exists or is already verified.
    return { ok: true };
  }
  const language = normalizeLanguage(input.language, normalizeLanguage(user.language));
  if (language !== user.language) {
    db.prepare("UPDATE users SET language = ? WHERE id = ?").run(language, user.id);
  }
  consumeRateLimit(`send-code:user:${user.id}`, 3, 15 * 60 * 1000);
  consumeRateLimit(`send-code:cooldown:${user.id}`, 1, 45 * 1000);
  const { code } = issueVerificationCode(user.id, email);
  await sendVerificationMail({ to: email, code, expiresInMinutes: VERIFICATION_CODE_TTL_MINUTES, language });
  return { ok: true };
}

export function verifyEmailCode(input: { email: unknown; code: unknown; clientKey?: string }) {
  const email = normalizeAndValidateEmail(input.email);
  const code = typeof input.code === "string" ? input.code.trim() : "";
  const clientKey = input.clientKey || "local";
  consumeRateLimit(`verify:ip:${clientKey}`, 30, 15 * 60 * 1000);
  consumeRateLimit(`verify:email:${email}`, 10, 15 * 60 * 1000);
  if (!/^\d{6}$/.test(code)) {
    throw Errors.invalidVerificationCode();
  }

  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (!user || user.deleted_at) {
    throw Errors.invalidVerificationCode();
  }
  if (user.email_verified_at) {
    throw Errors.alreadyVerified();
  }

  const record = db
    .prepare("SELECT * FROM email_verification_codes WHERE user_id = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1")
    .get(user.id) as
    | { id: number; code_hash: string; expires_at: string; attempts: number }
    | undefined;
  if (!record) {
    throw Errors.invalidVerificationCode();
  }

  const attempts = record.attempts + 1;
  if (record.expires_at <= nowIso() || attempts > MAX_VERIFICATION_ATTEMPTS) {
    db.prepare("UPDATE email_verification_codes SET consumed_at = ? WHERE id = ?").run(nowIso(), record.id);
    throw Errors.invalidVerificationCode();
  }
  db.prepare("UPDATE email_verification_codes SET attempts = ? WHERE id = ?").run(attempts, record.id);

  const expected = Buffer.from(record.code_hash, "hex");
  const supplied = Buffer.from(hashCode("verify", user.id, code), "hex");
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    throw Errors.invalidVerificationCode();
  }

  const verifiedAt = nowIso();
  let token = "";
  transaction(() => {
    db.prepare("UPDATE email_verification_codes SET consumed_at = ? WHERE id = ?").run(verifiedAt, record.id);
    db.prepare("UPDATE users SET email_verified_at = ? WHERE id = ?").run(verifiedAt, user.id);
    db.prepare("INSERT INTO profiles(user_id, created_at) VALUES(?, ?) ON CONFLICT(user_id) DO NOTHING").run(user.id, verifiedAt);
    maybeGrantAdmin(user.id, user.email);
    token = createSession(user.id);
  });

  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
  return { user: toAuthUser(updated), token };
}

export async function loginWithPassword(input: { email: unknown; password: unknown; clientKey?: string }) {
  const email = typeof input.email === "string" ? input.email.trim().toLowerCase() : "";
  const password = typeof input.password === "string" ? input.password : "";
  const clientKey = input.clientKey || "local";
  consumeRateLimit(`login:ip:${clientKey}`, 30, 15 * 60 * 1000);
  consumeRateLimit(`login:email:${email || "empty"}`, 10, 15 * 60 * 1000);
  if (!email || password.length === 0 || password.length > 128) {
    throw Errors.invalidCredentials();
  }
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  const passwordOk = await verifyPassword(password, user?.password_hash || DUMMY_PASSWORD_HASH);
  if (!user || !passwordOk || user.deleted_at) {
    throw Errors.invalidCredentials();
  }
  if (user.email_verified_at) {
    maybeGrantAdmin(user.id, user.email);
  }
  const token = createSession(user.id);
  return { user: toAuthUser(user), token };
}

function issuePasswordResetCode(userId: string) {
  const db = getDb();
  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
  const now = nowIso();
  const expiresAt = new Date(Date.now() + VERIFICATION_CODE_TTL_MINUTES * 60 * 1000).toISOString();
  db.prepare("UPDATE password_reset_codes SET consumed_at = ? WHERE user_id = ? AND consumed_at IS NULL").run(now, userId);
  db.prepare(
    "INSERT INTO password_reset_codes(user_id, code_hash, expires_at, attempts, created_at) VALUES(?, ?, ?, 0, ?)"
  ).run(userId, hashCode("reset", userId, code), expiresAt, now);
  return code;
}

export async function requestPasswordReset(input: { email: unknown; language?: unknown; clientKey?: string }) {
  const email = normalizeAndValidateEmail(input.email);
  const clientKey = input.clientKey || "local";
  consumeRateLimit(`forgot:ip:${clientKey}`, 20, 15 * 60 * 1000);
  consumeRateLimit(`forgot:email:${email}`, 5, 15 * 60 * 1000);
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (!user || !user.email_verified_at || user.deleted_at) {
    return { ok: true };
  }
  consumeRateLimit(`forgot:user:${user.id}`, 3, 15 * 60 * 1000);
  consumeRateLimit(`forgot:cooldown:${user.id}`, 1, 45 * 1000);
  const language = normalizeLanguage(input.language, normalizeLanguage(user.language));
  const code = issuePasswordResetCode(user.id);
  await sendPasswordResetMail({ to: email, code, expiresInMinutes: VERIFICATION_CODE_TTL_MINUTES, language });
  return { ok: true };
}

export async function resetPasswordWithCode(input: { email: unknown; code: unknown; password: unknown; clientKey?: string }) {
  const email = normalizeAndValidateEmail(input.email);
  const password = validatePassword(input.password);
  const code = typeof input.code === "string" ? input.code.trim() : "";
  const clientKey = input.clientKey || "local";
  consumeRateLimit(`reset:ip:${clientKey}`, 30, 15 * 60 * 1000);
  consumeRateLimit(`reset:email:${email}`, 10, 15 * 60 * 1000);
  if (!/^\d{6}$/.test(code)) {
    throw Errors.invalidVerificationCode();
  }
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE email = ?").get(email) as UserRow | undefined;
  if (!user || !user.email_verified_at || user.deleted_at) {
    throw Errors.invalidVerificationCode();
  }
  const record = db
    .prepare("SELECT * FROM password_reset_codes WHERE user_id = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1")
    .get(user.id) as { id: number; code_hash: string; expires_at: string; attempts: number } | undefined;
  if (!record) {
    throw Errors.invalidVerificationCode();
  }
  const attempts = record.attempts + 1;
  if (record.expires_at <= nowIso() || attempts > MAX_VERIFICATION_ATTEMPTS) {
    db.prepare("UPDATE password_reset_codes SET consumed_at = ? WHERE id = ?").run(nowIso(), record.id);
    throw Errors.invalidVerificationCode();
  }
  db.prepare("UPDATE password_reset_codes SET attempts = ? WHERE id = ?").run(attempts, record.id);
  const expected = Buffer.from(record.code_hash, "hex");
  const supplied = Buffer.from(hashCode("reset", user.id, code), "hex");
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    throw Errors.invalidVerificationCode();
  }

  const passwordHash = await hashPassword(password);
  const now = nowIso();
  transaction(() => {
    db.prepare("UPDATE password_reset_codes SET consumed_at = ? WHERE user_id = ? AND consumed_at IS NULL").run(now, user.id);
    db.prepare("UPDATE users SET password_hash = ?, email_verified_at = ? WHERE id = ?").run(passwordHash, now, user.id);
    db.prepare("DELETE FROM sessions WHERE user_id = ?").run(user.id);
    db.prepare("INSERT INTO profiles(user_id, created_at) VALUES(?, ?) ON CONFLICT(user_id) DO NOTHING").run(user.id, now);
  });
  return { ok: true };
}

export async function requestEmailReverification(userId: string, clientKey = "local") {
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRow | undefined;
  if (!user || user.deleted_at) {
    throw Errors.authRequired();
  }
  const initialVerification = !user.email_verified_at;
  if (!initialVerification && !needsEmailReverification(user)) {
    return { ok: true, alreadyVerified: true };
  }
  consumeRateLimit(`reverify:ip:${clientKey}`, 20, 15 * 60 * 1000);
  consumeRateLimit(`reverify:user:${user.id}`, 3, 15 * 60 * 1000);
  consumeRateLimit(`reverify:cooldown:${user.id}`, 1, 45 * 1000);
  const { code } = issueVerificationCode(user.id, user.email);
  if (initialVerification) {
    await sendVerificationMail({
      to: user.email,
      code,
      expiresInMinutes: VERIFICATION_CODE_TTL_MINUTES,
      language: normalizeLanguage(user.language)
    });
  } else {
    await sendReverificationMail({
      to: user.email,
      code,
      expiresInMinutes: VERIFICATION_CODE_TTL_MINUTES,
      language: normalizeLanguage(user.language)
    });
  }
  return { ok: true };
}

export function confirmEmailReverification(userId: string, rawCode: unknown) {
  const code = typeof rawCode === "string" ? rawCode.trim() : "";
  if (!/^\d{6}$/.test(code)) {
    throw Errors.invalidVerificationCode();
  }
  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE id = ?").get(userId) as UserRow | undefined;
  if (!user || user.deleted_at) {
    throw Errors.authRequired();
  }
  if (user.email_verified_at && !needsEmailReverification(user)) {
    return { user: toAuthUser(user) };
  }
  const record = db
    .prepare("SELECT * FROM email_verification_codes WHERE user_id = ? AND consumed_at IS NULL ORDER BY id DESC LIMIT 1")
    .get(user.id) as { id: number; code_hash: string; expires_at: string; attempts: number } | undefined;
  if (!record) {
    throw Errors.invalidVerificationCode();
  }
  const attempts = record.attempts + 1;
  if (record.expires_at <= nowIso() || attempts > MAX_VERIFICATION_ATTEMPTS) {
    db.prepare("UPDATE email_verification_codes SET consumed_at = ? WHERE id = ?").run(nowIso(), record.id);
    throw Errors.invalidVerificationCode();
  }
  db.prepare("UPDATE email_verification_codes SET attempts = ? WHERE id = ?").run(attempts, record.id);
  const expected = Buffer.from(record.code_hash, "hex");
  const supplied = Buffer.from(hashCode("verify", user.id, code), "hex");
  if (expected.length !== supplied.length || !crypto.timingSafeEqual(expected, supplied)) {
    throw Errors.invalidVerificationCode();
  }
  const verifiedAt = nowIso();
  transaction(() => {
    db.prepare("UPDATE email_verification_codes SET consumed_at = ? WHERE id = ?").run(verifiedAt, record.id);
    db.prepare("UPDATE users SET email_verified_at = ? WHERE id = ?").run(verifiedAt, user.id);
    db.prepare("INSERT INTO profiles(user_id, created_at) VALUES(?, ?) ON CONFLICT(user_id) DO NOTHING").run(user.id, verifiedAt);
    maybeGrantAdmin(user.id, user.email);
  });
  const updated = db.prepare("SELECT * FROM users WHERE id = ?").get(user.id) as UserRow;
  return { user: toAuthUser(updated) };
}
