"use client";

import type { AuthUser } from "@/lib/auth-types";
import { apiRequest } from "@/lib/api";
import { clearNavigationCache } from "@/lib/navigation";

let cachedUser: AuthUser | null | undefined;
let pending: Promise<AuthUser | null> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) {
    listener();
  }
}

export function getCachedAuthUser() {
  return cachedUser;
}

export function subscribeAuth(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setAuthUser(user: AuthUser | null) {
  if (user === null || (cachedUser && user && cachedUser.id !== user.id)) {
    clearNavigationCache();
  }
  cachedUser = user;
  emit();
}

export async function loadAuthUser(force = false): Promise<AuthUser | null> {
  if (!force && cachedUser !== undefined) {
    return cachedUser;
  }
  if (!force && pending) {
    return pending;
  }
  pending = fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" })
    .then(async (response) => {
      const payload = (await response.json().catch(() => null)) as { user?: AuthUser | null } | null;
      cachedUser = response.ok ? payload?.user ?? null : null;
      return cachedUser;
    })
    .catch(() => {
      if (cachedUser === undefined) {
        cachedUser = null;
      }
      return cachedUser;
    })
    .finally(() => {
      pending = null;
      emit();
    });
  return pending;
}

export async function signOut() {
  try {
    await apiRequest("/api/auth/logout", { method: "POST" });
  } finally {
    setAuthUser(null);
  }
}
