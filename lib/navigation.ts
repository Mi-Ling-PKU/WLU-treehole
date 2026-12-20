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
  savedAt: number;
};

export type MessagesSnapshot = {
  messages: Message[];
  savedAt: number;
};

type NavigationApi = {
  currentEntry?: { key?: string; index?: number } | null;
  entries?: () => Array<{ url?: string; key?: string; index?: number }>;
};

const ORIGIN_PREFIX = "treehole:return:";
const BOARD_PREFIX = "treehole:board:";
const MESSAGES_PREFIX = "treehole:messages:";
const REPLY_SCROLL_PREFIX = "treehole:reply-scroll:";
const ANCHOR_PREFIX = "treehole:anchor:";
const BOARD_RESET_PREFIX = "treehole:board-reset:";
const BOARD_MODES = ["all", "favorites"] as const;
export const BOARD_POST_UPDATED_EVENT = "treehole:board-post-updated";
export const BOARD_POST_REMOVED_EVENT = "treehole:board-post-removed";
export const BOARD_TAB_EVENT = "treehole:board-tab";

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

export function historyEntryKey() {
  if (typeof window === "undefined") {
    return "static";
  }
  const navigation = (window as unknown as { navigation?: NavigationApi }).navigation;
  const key = navigation?.currentEntry?.key;
  if (typeof key === "string" && key) {
    return key;
  }
  return `${window.location.pathname}${window.location.search}`;
}

export function previousHistoryTarget(): { href: string; labelKey: string; labelParams?: Record<string, number> } | null {
  if (typeof window === "undefined") {
    return null;
  }
  const navigation = (window as unknown as { navigation?: NavigationApi }).navigation;
  const entries = navigation?.entries?.();
  const current = navigation?.currentEntry;
  if (!entries || !current || typeof current.index !== "number" || current.index <= 0) {
    return null;
  }
  const previous = entries[current.index - 1];
  if (!previous?.url) {
    return null;
  }
  try {
    const url = new URL(previous.url);
    if (url.origin !== window.location.origin) {
      return null;
    }
    const path = url.pathname;
    if (path === "/") {
      return { href: `${path}${url.search}`, labelKey: "返回广场" };
    }
    if (path === "/favorites") {
      return { href: `${path}${url.search}`, labelKey: "返回关注" };
    }
    if (path === "/messages") {
      return { href: `${path}${url.search}`, labelKey: "返回消息" };
    }
    const numeric = /^\/post\/(\d+)$/.exec(path);
    if (numeric) {
      return {
        href: `${path}${url.search}`,
        labelKey: "返回#{number}",
        labelParams: { number: Number(numeric[1]) }
      };
    }
    if (path.startsWith("/post/")) {
      return { href: `${path}${url.search}`, labelKey: "返回上一帖" };
    }
    return { href: `${path}${url.search}`, labelKey: "返回上一页" };
  } catch {
    return null;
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

export function saveReturnAnchor(userId: string, postId: string) {
  const store = storage();
  if (!store) {
    return;
  }
  try {
    store.setItem(`${ANCHOR_PREFIX}${scope(userId)}:${historyEntryKey()}`, postId);
  } catch {
    // Ignore storage failures.
  }
}

export function readReturnAnchor(userId: string): string | null {
  const store = storage();
  if (!store) {
    return null;
  }
  try {
    return store.getItem(`${ANCHOR_PREFIX}${scope(userId)}:${historyEntryKey()}`);
  } catch {
    return null;
  }
}

export function markBoardSearchReset(userId: string) {
  const store = storage();
  if (!store) {
    return;
  }
  try {
    for (const mode of BOARD_MODES) {
      store.setItem(`${BOARD_RESET_PREFIX}${scope(userId)}:${mode}`, "1");
    }
  } catch {
    // Ignore storage failures.
  }
}

export function consumeBoardSearchReset(userId: string, mode: "all" | "favorites") {
  const store = storage();
  if (!store) {
    return false;
  }
  const key = `${BOARD_RESET_PREFIX}${scope(userId)}:${mode}`;
  try {
    const requested = store.getItem(key) === "1";
    if (requested) {
      store.removeItem(key);
    }
    return requested;
  } catch {
    return false;
  }
}

export function scrollToAnchor(anchorId: string) {
  if (typeof document === "undefined") {
    return false;
  }
  const article = Array.from(
    document.querySelectorAll<HTMLElement>("[data-post-id], [data-message-id]")
  ).find(
    (element) => element.dataset.postId === anchorId || element.dataset.messageId === anchorId
  );
  if (!article) {
    return false;
  }
  const navigation = document.querySelector<HTMLElement>("[data-site-nav]");
  const navigationHeight = navigation?.getBoundingClientRect().height ?? 0;
  const top = article.getBoundingClientRect().top + window.scrollY - navigationHeight - 8;
  window.scrollTo(0, Math.max(0, top));
  return true;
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

export function applyBoardPostUpdate(
  posts: PostSummary[],
  post: PostSummary,
  mode: "all" | "favorites",
  activeQuery: string
) {
  const exists = posts.some((item) => item.id === post.id);
  let nextPosts = exists ? posts.map((item) => (item.id === post.id ? post : item)) : posts;
  if (mode === "favorites" && activeQuery === "") {
    if (post.is_favorited && !exists) {
      nextPosts = [post, ...nextPosts];
    } else if (!post.is_favorited) {
      nextPosts = nextPosts.filter((item) => item.id !== post.id);
    }
  }
  return nextPosts;
}

export function syncBoardSnapshotPost(userId: string, post: PostSummary) {
  for (const mode of BOARD_MODES) {
    const snapshot = readBoardSnapshot(userId, mode);
    if (!snapshot) {
      continue;
    }
    saveBoardSnapshot(userId, mode, {
      query: snapshot.query,
      activeQuery: snapshot.activeQuery,
      searchScope: snapshot.searchScope,
      posts: applyBoardPostUpdate(snapshot.posts, post, mode, snapshot.activeQuery)
    });
  }
}

export function removeBoardSnapshotPost(userId: string, postId: string) {
  for (const mode of BOARD_MODES) {
    const snapshot = readBoardSnapshot(userId, mode);
    if (!snapshot || !snapshot.posts.some((item) => item.id === postId)) {
      continue;
    }
    saveBoardSnapshot(userId, mode, {
      query: snapshot.query,
      activeQuery: snapshot.activeQuery,
      searchScope: snapshot.searchScope,
      posts: snapshot.posts.filter((item) => item.id !== postId)
    });
  }
}

export function rememberReferenceReturn(
  userId: string,
  sourcePostId: string | undefined,
  currentPublicNo: number,
  targetPublicNo: number,
  withOrigin: boolean
) {
  if (sourcePostId) {
    saveReturnAnchor(userId, sourcePostId);
  }
  if (withOrigin) {
    rememberReturnOrigin(userId, `/post/${targetPublicNo}`, {
      href: `/post/${currentPublicNo}`,
      labelKey: "返回#{number}",
      labelParams: { number: currentPublicNo }
    });
    return;
  }
  const path = window.location.pathname;
  if (path === "/" || path === "/favorites") {
    rememberReturnOrigin(userId, `/post/${targetPublicNo}`, {
      href: path,
      labelKey: path === "/favorites" ? "返回关注" : "返回广场"
    });
  }
}

export function saveBoardSnapshot(
  userId: string,
  mode: "all" | "favorites",
  snapshot: Omit<BoardSnapshot, "savedAt">
) {
  writeJson(`${BOARD_PREFIX}${scope(userId)}:${mode}`, { ...snapshot, version: 2, savedAt: Date.now() });
}

export function readBoardSnapshot(userId: string, mode: "all" | "favorites"): BoardSnapshot | null {
  const key = `${BOARD_PREFIX}${scope(userId)}:${mode}`;
  const snapshot = readJson<BoardSnapshot & { version?: number }>(key);
  if (snapshot && snapshot.version !== 2) {
    try { storage()?.removeItem(key); } catch { /* Ignore unavailable browser storage. */ }
    return null;
  }
  return snapshot && Array.isArray(snapshot.posts) ? snapshot : null;
}

export function saveMessagesSnapshot(userId: string, messages: Message[]) {
  writeJson(`${MESSAGES_PREFIX}${scope(userId)}:snapshot`, {
    messages,
    savedAt: Date.now()
  } satisfies MessagesSnapshot);
}

export function readMessagesSnapshot(userId: string): MessagesSnapshot | null {
  const snapshot = readJson<MessagesSnapshot>(`${MESSAGES_PREFIX}${scope(userId)}:snapshot`);
  return snapshot && Array.isArray(snapshot.messages) ? snapshot : null;
}

export function saveReplyScrollPosition(userId: string, postId: string, query: string, scrollLeft: number) {
  const store = storage();
  if (!store) {
    return;
  }
  try {
    store.setItem(`${REPLY_SCROLL_PREFIX}${scope(userId)}:${postId}:${query}:${historyEntryKey()}`, String(Math.round(scrollLeft)));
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
    const raw = store.getItem(`${REPLY_SCROLL_PREFIX}${scope(userId)}:${postId}:${query}:${historyEntryKey()}`);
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
  const prefixes = [
    ORIGIN_PREFIX,
    BOARD_PREFIX,
    MESSAGES_PREFIX,
    REPLY_SCROLL_PREFIX,
    ANCHOR_PREFIX,
    BOARD_RESET_PREFIX
  ];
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
