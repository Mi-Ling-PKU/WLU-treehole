import type { Message, PostSummary } from "@/lib/types";
import type { SearchScope } from "@/lib/data";

export type ReturnOrigin = {
  href: string;
  labelKey: string;
  labelParams?: Record<string, string | number>;
  savedAt: number;
};

export type BoardSnapshot = {
  query: string;
  activeQuery: string;
  searchScope: SearchScope;
  posts: PostSummary[];
  scrollY: number;
  savedAt: number;
};

export type MessagesSnapshot = {
  messages: Message[];
  scrollY: number;
  savedAt: number;
};

const ORIGIN_PREFIX = "treehole:return:";
const BOARD_PREFIX = "treehole:board:";
const MESSAGES_KEY = "treehole:messages:snapshot";
const SCROLL_PREFIX = "treehole:scroll:";

function storage() {
  if (typeof window === "undefined") {
    return null;
  }
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function pathnameOf(href: string) {
  try {
    return new URL(href, window.location.origin).pathname;
  } catch {
    return href.split("?")[0];
  }
}

function readJson<T>(key: string): T | null {
  const store = storage();
  if (!store) {
    return null;
  }
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown) {
  const store = storage();
  if (!store) {
    return;
  }
  try {
    store.setItem(key, JSON.stringify(value));
  } catch {
    // Session storage can be unavailable or full; navigation must still work.
  }
}

export function rememberReturnOrigin(
  targetHref: string,
  origin: { href: string; labelKey: string; labelParams?: Record<string, string | number> }
) {
  if (typeof window === "undefined") {
    return;
  }
  writeJson(`${ORIGIN_PREFIX}${pathnameOf(targetHref)}`, { ...origin, savedAt: Date.now() });
}

export function readReturnOrigin(pathname: string): ReturnOrigin | null {
  const origin = readJson<ReturnOrigin>(`${ORIGIN_PREFIX}${pathname}`);
  return origin && origin.href ? origin : null;
}

export function saveBoardSnapshot(mode: "all" | "favorites", snapshot: Omit<BoardSnapshot, "savedAt">) {
  writeJson(`${BOARD_PREFIX}${mode}`, { ...snapshot, savedAt: Date.now() });
}

export function readBoardSnapshot(mode: "all" | "favorites"): BoardSnapshot | null {
  const snapshot = readJson<BoardSnapshot>(`${BOARD_PREFIX}${mode}`);
  return snapshot && Array.isArray(snapshot.posts) ? snapshot : null;
}

export function saveMessagesSnapshot(messages: Message[], scrollY: number) {
  writeJson(MESSAGES_KEY, { messages, scrollY, savedAt: Date.now() } satisfies MessagesSnapshot);
}

export function readMessagesSnapshot(): MessagesSnapshot | null {
  const snapshot = readJson<MessagesSnapshot>(MESSAGES_KEY);
  return snapshot && Array.isArray(snapshot.messages) ? snapshot : null;
}

export function saveScrollPosition(key: string, scrollY = window.scrollY) {
  if (typeof window === "undefined") {
    return;
  }
  const store = storage();
  if (!store) {
    return;
  }
  try {
    store.setItem(`${SCROLL_PREFIX}${key}`, String(Math.round(scrollY)));
  } catch {
    // Ignore storage failures.
  }
}

export function readScrollPosition(key: string): number | null {
  const store = storage();
  if (!store) {
    return null;
  }
  try {
    const raw = store.getItem(`${SCROLL_PREFIX}${key}`);
    if (raw === null) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
