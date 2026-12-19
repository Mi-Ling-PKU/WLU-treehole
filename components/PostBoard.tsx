"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Plus, Search, Settings2 } from "lucide-react";
import { ComposerDrawer } from "@/components/ComposerDrawer";
import { EmptyState } from "@/components/EmptyState";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { listPosts } from "@/lib/data";
import type { SearchScope } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";
import {
  BOARD_POST_REMOVED_EVENT,
  BOARD_POST_UPDATED_EVENT,
  BOARD_TAB_EVENT,
  applyBoardPostUpdate,
  consumeBoardSearchReset,
  readBoardSnapshot,
  rememberReturnOrigin,
  saveBoardSnapshot,
  saveReturnAnchor,
} from "@/lib/navigation";
import type { PostSummary } from "@/lib/types";
import { useAuthUser } from "@/lib/use-auth";
import { getCachedAuthUser } from "@/lib/auth-client";
import { rotateReplyToneEpoch, rotateReplyTonesOnReload } from "@/lib/reply-colors";

let reloadSearchResetConsumed = false;

function consumeReloadSearchReset() {
  if (reloadSearchResetConsumed) {
    return false;
  }
  reloadSearchResetConsumed = true;
  const entry = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
  return entry?.type === "reload";
}

export function PostBoard({
  mode
}: {
  mode: "all" | "favorites";
}) {
  const { t } = useLanguage();
  const { user } = useAuthUser();
  const router = useRouter();
  const pathname = usePathname();
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [searchScope, setSearchScope] = useState<SearchScope>("all");
  const [searchSettingsOpen, setSearchSettingsOpen] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const initializedKeyRef = useRef<string | null>(null);
  const fetchSequenceRef = useRef(0);
  const pullRef = useRef({ startY: null as number | null, distance: 0 });
  const userId = user?.id ?? "";

  const fetchPosts = useCallback(async (queryText: string, scope: SearchScope) => {
    const sequence = (fetchSequenceRef.current += 1);
    setLoading(true);
    setError(null);

    try {
      const nextPosts = await listPosts(queryText ? "search" : mode, queryText, scope);
      if (sequence !== fetchSequenceRef.current) {
        return;
      }
      setPosts(nextPosts);
    } catch (loadError) {
      if (sequence !== fetchSequenceRef.current) {
        return;
      }
      setError(loadError instanceof Error ? loadError.message : t("加载失败，请重试。"));
    } finally {
      if (sequence === fetchSequenceRef.current) {
        setLoading(false);
      }
    }
  }, [mode, t]);

  const resetBoardSearch = useCallback(() => {
    rotateReplyToneEpoch();
    setQuery("");
    setActiveQuery("");
    setSearchScope("all");
    return fetchPosts("", "all");
  }, [fetchPosts]);

  useEffect(() => {
    rotateReplyTonesOnReload();
    const key = `${userId}:${mode}`;
    if (!userId || initializedKeyRef.current === key) {
      return;
    }
    initializedKeyRef.current = key;
    const snapshot = readBoardSnapshot(userId, mode);
    const reloadRequested = consumeReloadSearchReset();
    const resetRequested = consumeBoardSearchReset(userId, mode);
    if (snapshot && !(snapshot.activeQuery && (resetRequested || reloadRequested))) {
      setQuery(snapshot.query);
      setActiveQuery(snapshot.activeQuery);
      setSearchScope(snapshot.searchScope);
      setPosts(snapshot.posts);
      setLoading(false);
      setHydrated(true);
      return;
    }
    if (snapshot) {
      setQuery("");
      setActiveQuery("");
      setSearchScope("all");
      setPosts([]);
      setHydrated(true);
      void fetchPosts("", "all");
      return;
    }
    setHydrated(true);
    void listPosts(mode, "", "all")
      .then((nextPosts) => setPosts(nextPosts))
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : t("加载失败，请重试。")))
      .finally(() => setLoading(false));
  }, [fetchPosts, mode, t, userId]);

  useEffect(() => {
    if (!hydrated || !userId) {
      return;
    }
    const persistSnapshot = () => {
      saveBoardSnapshot(userId, mode, { query, activeQuery, searchScope, posts });
    };
    window.addEventListener("pagehide", persistSnapshot);
    return () => {
      window.removeEventListener("pagehide", persistSnapshot);
      if (getCachedAuthUser()?.id === userId) {
        persistSnapshot();
      }
    };
  }, [activeQuery, hydrated, mode, posts, query, searchScope, userId]);

  useEffect(() => {
    const handleBoardTab = () => {
      if (userId) {
        consumeBoardSearchReset(userId, mode);
      }
      if (activeQuery || window.scrollY <= 1) {
        if (window.scrollY > 1) {
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
        void resetBoardSearch();
      } else {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };
    window.addEventListener(BOARD_TAB_EVENT, handleBoardTab);
    return () => window.removeEventListener(BOARD_TAB_EVENT, handleBoardTab);
  }, [activeQuery, mode, resetBoardSearch, userId]);

  useEffect(() => {
    const onBoardPath = (mode === "all" && pathname === "/") || (mode === "favorites" && pathname === "/favorites");
    if (!userId || !onBoardPath) {
      return;
    }
    if (consumeBoardSearchReset(userId, mode) && activeQuery) {
      void resetBoardSearch();
    }
  }, [activeQuery, mode, pathname, resetBoardSearch, userId]);

  useEffect(() => {
    const handleUpdated = (event: Event) => {
      const post = (event as CustomEvent<PostSummary>).detail;
      setPosts((current) => applyBoardPostUpdate(current, post, mode, activeQuery));
    };
    const handleRemoved = (event: Event) => {
      const postId = (event as CustomEvent<string>).detail;
      setPosts((current) => current.filter((post) => post.id !== postId));
    };
    window.addEventListener(BOARD_POST_UPDATED_EVENT, handleUpdated);
    window.addEventListener(BOARD_POST_REMOVED_EVENT, handleRemoved);
    return () => {
      window.removeEventListener(BOARD_POST_UPDATED_EVENT, handleUpdated);
      window.removeEventListener(BOARD_POST_REMOVED_EVENT, handleRemoved);
    };
  }, [activeQuery, mode]);

  function startPull(event: React.TouchEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    if (window.scrollY > 0 || composerOpen || pullRefreshing || target.closest("input, textarea, button, a")) {
      pullRef.current.startY = null;
      return;
    }
    pullRef.current.startY = event.touches[0]?.clientY ?? null;
  }

  function movePull(event: React.TouchEvent<HTMLElement>) {
    if (pullRef.current.startY === null) {
      return;
    }
    if (window.scrollY > 0) {
      pullRef.current.startY = null;
      pullRef.current.distance = 0;
      setPullDistance(0);
      return;
    }
    const delta = (event.touches[0]?.clientY ?? pullRef.current.startY) - pullRef.current.startY;
    const distance = delta > 0 ? Math.min(110, delta * 0.55) : 0;
    pullRef.current.distance = distance;
    setPullDistance(distance);
  }

  function endPull() {
    if (pullRef.current.startY === null) {
      return;
    }
    pullRef.current.startY = null;
    const shouldRefresh = pullRef.current.distance >= 60;
    pullRef.current.distance = 0;
    setPullDistance(0);
    if (shouldRefresh) {
      setPullRefreshing(true);
      void resetBoardSearch().finally(() => setPullRefreshing(false));
    }
  }

  function cancelPull() {
    pullRef.current.startY = null;
    pullRef.current.distance = 0;
    setPullDistance(0);
  }

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextQuery = query.trim();
    setActiveQuery(nextQuery);
    void fetchPosts(nextQuery, searchScope);
  }

  function clearSearch() {
    setQuery("");
    setActiveQuery("");
    void fetchPosts("", searchScope);
  }

  function updatePostFavorite(postId: string, favorited: boolean, count: number) {
    setPosts((current) =>
      current.map((post) =>
        post.id === postId ? { ...post, is_favorited: favorited, favorite_count: count } : post
      )
    );
  }

  function removeUnfollowedFromFavorites(postId: string, favorited: boolean) {
    if (mode === "favorites" && activeQuery === "" && !favorited) {
      setPosts((current) => current.filter((post) => post.id !== postId));
    }
  }

  async function handleCreated() {
    setComposerOpen(false);
    await fetchPosts(activeQuery, searchScope);
  }

  function openPost(post: PostSummary, withReplyBox = false) {
    const target = withReplyBox ? `/post/${post.public_no}?reply=1` : `/post/${post.public_no}`;
    if (userId) {
      saveBoardSnapshot(userId, mode, { query, activeQuery, searchScope, posts });
      saveReturnAnchor(userId, post.id);
    }
    rememberReturnOrigin(userId, target, {
      href: mode === "favorites" ? "/favorites" : "/",
      labelKey: mode === "favorites" ? "返回关注" : "返回广场"
    });
    router.push(target);
  }

  return (
    <main
      className="mx-auto max-w-3xl overscroll-y-contain px-4 py-4 sm:px-6"
      onTouchStart={startPull}
      onTouchMove={movePull}
      onTouchEnd={endPull}
      onTouchCancel={cancelPull}
    >
      <section className="space-y-4">
        {pullDistance > 0 || pullRefreshing ? (
          <div className="flex justify-center py-1 text-xs text-overlay/70" role="status">
            {pullRefreshing ? t("刷新中...") : pullDistance >= 60 ? t("松开刷新") : t("下拉刷新")}
          </div>
        ) : null}
        {composerOpen ? (
          <ComposerDrawer title={t("写新树洞")} onClose={() => setComposerOpen(false)}>
            <PostComposer onCreated={handleCreated} surface="plain" draftKey="treehole:draft:new-post" />
          </ComposerDrawer>
        ) : null}

        <form onSubmit={submitSearch} className="flex flex-wrap items-center gap-2 rounded-md border border-ink/10 bg-panel/90 p-2 shadow-soft">
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-md bg-moss/[0.12] px-3 text-moss transition-colors duration-150 hover:bg-moss/[0.18] active:bg-moss/[0.24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
            aria-label={t("发布树洞")}
            title={t("发布树洞")}
          >
            <Plus size={20} strokeWidth={2.5} aria-hidden="true" />
            <span className="text-sm font-medium">{t("新树洞")}</span>
          </button>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("搜索内容或#ID")}
            className="focus-ring min-w-0 flex-1 rounded-md border border-ink/15 bg-paper px-3 py-2 text-sm"
          />
          <button
            type="submit"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-ink/10 bg-panel text-ink/65 hover:bg-mist hover:text-ink"
            aria-label={t("搜索")}
            title={t("搜索")}
          >
            <Search size={16} aria-hidden="true" />
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setSearchSettingsOpen((value) => !value)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-ink/10 bg-panel text-ink/70 hover:bg-mist hover:text-ink"
              aria-label={t("搜索设置")}
              title={t("搜索设置")}
            >
              <Settings2 size={16} aria-hidden="true" />
            </button>
            {searchSettingsOpen ? (
              <div className="absolute right-0 top-11 z-20 w-40 rounded-md border border-ink/10 bg-panel p-1 text-sm shadow-soft">
                <button
                  type="button"
                  onClick={() => {
                    setSearchScope("posts");
                    setSearchSettingsOpen(false);
                    if (activeQuery) {
                      void fetchPosts(activeQuery, "posts");
                    }
                  }}
                  className={`block w-full rounded-md px-3 py-2 text-left ${searchScope === "posts" ? "bg-mist text-ink" : "text-ink/65 hover:bg-mist hover:text-ink"}`}
                >
                  {t("搜索树洞")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchScope("all");
                    setSearchSettingsOpen(false);
                    if (activeQuery) {
                      void fetchPosts(activeQuery, "all");
                    }
                  }}
                  className={`block w-full rounded-md px-3 py-2 text-left ${searchScope === "all" ? "bg-mist text-ink" : "text-ink/65 hover:bg-mist hover:text-ink"}`}
                >
                  {t("搜索树洞和回复")}
                </button>
              </div>
            ) : null}
          </div>
        </form>
        {activeQuery ? (
          <button type="button" onClick={clearSearch} className="rounded-md px-2 py-1 text-xs font-medium text-overlay/70 hover:bg-overlay/10 hover:text-overlay">
            {t("清除搜索：{query}", { query: activeQuery })}
          </button>
        ) : null}

        {loading ? <p className="text-sm text-overlay/70">{t("加载中...")}</p> : null}
        {error ? <p className="rounded-md bg-clay/10 p-3 text-sm text-clay">{error}</p> : null}
        {!loading && !error && posts.length === 0 ? (
          <EmptyState title={mode === "favorites" ? t("还没有关注") : t("还没有内容")} />
        ) : null}

        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onSelect={() => openPost(post)}
              onReplySelect={() => openPost(post, true)}
              onFavoriteChange={(favorited, count) => updatePostFavorite(post.id, favorited, count)}
              onFavoriteSuccess={(favorited) => removeUnfollowedFromFavorites(post.id, favorited)}
              onDeleted={() => void fetchPosts(activeQuery, searchScope)}
              searchQuery={activeQuery && searchScope === "all" ? activeQuery : undefined}
            />
          ))}
        </div>
      </section>
    </main>
  );
}
