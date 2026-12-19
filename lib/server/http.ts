import { NextRequest, NextResponse } from "next/server";
import type { AuthUser } from "@/lib/auth-types";
import { getSessionUser, SESSION_COOKIE, SESSION_TTL_DAYS } from "./auth";
import { AppError, Errors, isAppError } from "./errors";

export function errorResponse(error: unknown) {
  if (isAppError(error)) {
    return NextResponse.json({ error: error.code, message: error.message }, { status: error.status });
  }
  console.error("[treehole] unhandled API error:", error instanceof Error ? error.message : error);
  const internal = Errors.internal();
  return NextResponse.json({ error: internal.code, message: internal.message }, { status: internal.status });
}

export async function readJson(request: NextRequest): Promise<Record<string, unknown>> {
  try {
    const body = (await request.json()) as unknown;
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      throw Errors.invalidInput("请求格式不正确。");
    }
    return body as Record<string, unknown>;
  } catch (error) {
    if (isAppError(error)) {
      throw error;
    }
    throw Errors.invalidInput("请求格式不正确。");
  }
}

export function getClientKey(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for");
  const realIp = request.headers.get("x-real-ip");
  return (forwarded?.split(",")[0]?.trim() || realIp || "local").slice(0, 100);
}

export function getRequestUser(request: NextRequest): AuthUser | null {
  return getSessionUser(request.cookies.get(SESSION_COOKIE)?.value);
}

export function requireRequestUser(request: NextRequest): AuthUser {
  const user = getRequestUser(request);
  if (!user) {
    throw Errors.authRequired();
  }
  if (user.needsEmailVerification) {
    throw Errors.emailVerificationRequired();
  }
  if (user.needsEmailReverification) {
    throw Errors.emailReverificationRequired();
  }
  return user;
}

export function assertSameOrigin(request: NextRequest) {
  if (request.method === "GET" || request.method === "HEAD" || request.method === "OPTIONS") {
    return;
  }
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "cross-site") {
    throw new AppError("CSRF_REJECTED", "请求来源不正确。", 403);
  }
  if (!origin) {
    return;
  }
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(request.url).origin);
  } catch {
    // ignore malformed request URL
  }
  const host = request.headers.get("host");
  if (host) {
    allowed.add(`http://${host}`);
    allowed.add(`https://${host}`);
  }
  if (process.env.APP_ORIGIN) {
    allowed.add(process.env.APP_ORIGIN.replace(/\/$/, ""));
  }
  if (!allowed.has(origin)) {
    throw new AppError("CSRF_REJECTED", "请求来源不正确。", 403);
  }
}

function shouldUseSecureCookie() {
  if (process.env.COOKIE_SECURE === "true") {
    return true;
  }
  if (process.env.COOKIE_SECURE === "false") {
    return false;
  }
  return process.env.NODE_ENV === "production";
}

export function setSessionCookie(response: NextResponse, token: string) {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: SESSION_TTL_DAYS * 24 * 60 * 60
  });
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(),
    path: "/",
    maxAge: 0
  });
}
