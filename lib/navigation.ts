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
const MESSAGES_PREFIX = "treehole:messages:";
const SCROLL_PREFIX = "treehole:scroll:";
const REPLY_SCROLL_PREFIX = "treehole:reply-scroll:";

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

function scope(userId: string) {
  return userId || "anonymous";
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

export function boardScrollKey(mode: "all" | "favorites") {
  return `board:${mode}`;
}

export function messagesScrollKey() {
  return "messages";
}

export function rememberReturnOrigin(
  userId: string,
  targetHref: string,
  origin: { href: string; labelKey: string; labelParams?: Record<string, string | number> }
) {
  if (typeof window === "undefined") {
    return;
  }
  writeJson(`${ORIGIN_PREFIX}${scope(userId)}:${pathnameOf(targetHref)}`, { ...origin, savedAt: Date.now() });
}

export function readReturnOrigin(userId: string, pathname: string): ReturnOrigin | null {
  const origin = readJson<ReturnOrigin>(`${ORIGIN_PREFIX}${scope(userId)}:${pathname}`);
  return origin && origin.href ? origin : null;
}

export function saveBoardSnapshot(
  userId: string,
  mode: "all" | "favorites",
  snapshot: Omit<BoardSnapshot, "savedAt">
) {
  writeJson(`${BOARD_PREFIX}${scope(userId)}:${mode}`, { ...snapshot, savedAt: Date.now() });
}

export function readBoardSnapshot(userId: string, mode: "all" | "favorites"): BoardSnapshot | null {
  const snapshot = readJson<BoardSnapshot>(`${BOARD_PREFIX}${scope(userId)}:${mode}`);
  return snapshot && Array.isArray(snapshot.posts) ? snapshot : null;
}

export function saveMessagesSnapshot(userId: string, messages: Message[], scrollY: number) {
  writeJson(`${MESSAGES_PREFIX}${scope(userId)}:snapshot`, { messages, scrollY, savedAt: Date.now() } satisfies MessagesSnapshot);
}

export function readMessagesSnapshot(userId: string): MessagesSnapshot | null {
  const snapshot = readJson<MessagesSnapshot>(`${MESSAGES_PREFIX}${scope(userId)}:snapshot`);
  return snapshot && Array.isArray(snapshot.messages) ? snapshot : null;
}

export function saveScrollPosition(userId: string, key: string, scrollY = window.scrollY) {
  if (typeof window === "undefined") {
    return;
  }
  const store = storage();
  if (!store) {
    return;
  }
  try {
    store.setItem(`${SCROLL_PREFIX}${scope(userId)}:${key}`, String(Math.round(scrollY)));
  } catch {
    // Ignore storage failures.
  }
}

export function readScrollPosition(userId: string, key: string): number | null {
  const store = storage();
  if (!store) {
    return null;
  }
  try {
    const raw = store.getItem(`${SCROLL_PREFIX}${scope(userId)}:${key}`);
    if (raw === null) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function saveReplyScrollPosition(userId: string, postId: string, query: string, scrollLeft: number) {
  const store = storage();
  if (!store) {
    return;
  }
  try {
    store.setItem(`${REPLY_SCROLL_PREFIX}${scope(userId)}:${postId}:${query}`, String(Math.round(scrollLeft)));
  } catch {
    // Ignore storage failures.
  }
}

export function readReplyScrollPosition(userId: string, postId: string, query: string): number | null {
  const store = storage();
  if (!store) {
    return null;
  }
  try {
    const raw = store.getItem(`${REPLY_SCROLL_PREFIX}${scope(userId)}:${postId}:${query}`);
    if (raw === null) {
      return null;
    }
    const parsed = Number(raw);
    return Number.isFinite(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function clearNavigationCache() {
  const store = storage();
  if (!store) {
    return;
  }
  const prefixes = [ORIGIN_PREFIX, BOARD_PREFIX, MESSAGES_PREFIX, SCROLL_PREFIX, REPLY_SCROLL_PREFIX];
  try {
    for (let index = store.length - 1; index >= 0; index -= 1) {
      const key = store.key(index);
      if (key && prefixes.some((prefix) => key.startsWith(prefix))) {
        store.removeItem(key);
      }
    }
  } catch {
    // Ignore storage failures.
  }
}
