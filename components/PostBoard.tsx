"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Settings2 } from "lucide-react";
import { ComposerDrawer } from "@/components/ComposerDrawer";
import { EmptyState } from "@/components/EmptyState";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { PostDetailPanel } from "@/components/PostDetailPanel";
import { listPosts } from "@/lib/data";
import type { SearchScope } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";
import {
  boardScrollKey,
  readBoardSnapshot,
  readScrollPosition,
  rememberReturnOrigin,
  saveBoardSnapshot,
  saveScrollPosition
} from "@/lib/navigation";
import type { PostSummary } from "@/lib/types";
import { useAuthUser } from "@/lib/use-auth";
import { getCachedAuthUser } from "@/lib/auth-client";
import { rotateReplyToneEpoch, rotateReplyTonesOnReload } from "@/lib/reply-colors";

export function PostBoard({
  mode,
  title,
  description,
  showComposer,
  composerOpen: controlledComposerOpen,
  onComposerOpenChange,
  layout = "split"
}: {
  mode: "all" | "favorites";
  title?: string;
  description?: string;
  showComposer?: boolean;
  composerOpen?: boolean;
  onComposerOpenChange?: (open: boolean) => void;
  layout?: "split" | "centered";
}) {
  const { t } = useLanguage();
  const { user } = useAuthUser();
  const router = useRouter();
  const [posts, setPosts] = useState<PostSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [searchScope, setSearchScope] = useState<SearchScope>("all");
  const [searchSettingsOpen, setSearchSettingsOpen] = useState(false);
  const [internalComposerOpen, setInternalComposerOpen] = useState(false);
  const [detailReplyOpen, setDetailReplyOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [pullRefreshing, setPullRefreshing] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [scrollTarget, setScrollTarget] = useState<number | null>(null);
  const initializedKeyRef = useRef<string | null>(null);
  const fetchSequenceRef = useRef(0);
  const pullRef = useRef({ startY: null as number | null, distance: 0 });
  const composerOpen = controlledComposerOpen ?? internalComposerOpen;
  const setComposerOpen = onComposerOpenChange ?? setInternalComposerOpen;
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
      setSelectedId((current) => {
        if (current && nextPosts.some((post) => post.id === current)) {
          return current;
        }
        return layout === "split" ? nextPosts[0]?.id ?? null : null;
      });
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
  }, [layout, mode, t]);

  useLayoutEffect(() => {
    if (scrollTarget === null) {
      return;
    }
    window.scrollTo(0, scrollTarget);
    setScrollTarget(null);
  }, [scrollTarget]);

  useEffect(() => {
    rotateReplyTonesOnReload();
    const key = `${userId}:${mode}`;
    if (!userId || initializedKeyRef.current === key) {
      return;
    }
    initializedKeyRef.current = key;
    const snapshot = readBoardSnapshot(userId, mode);
    if (snapshot) {
      setQuery(snapshot.query);
      setActiveQuery(snapshot.activeQuery);
      setSearchScope(snapshot.searchScope);
      setPosts(snapshot.posts);
      setLoading(false);
      setScrollTarget(readScrollPosition(userId, boardScrollKey(mode)) ?? snapshot.scrollY);
      setHydrated(true);
      return;
    }
    setScrollTarget(0);
    setHydrated(true);
    void listPosts(mode, "", "all")
      .then((nextPosts) => setPosts(nextPosts))
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : t("加载失败，请重试。")))
      .finally(() => setLoading(false));
  }, [mode, t, userId]);

  useEffect(() => {
    if (!hydrated || !userId) {
      return;
    }
    const persistSnapshot = () => {
      saveBoardSnapshot(userId, mode, { query, activeQuery, searchScope, posts, scrollY: window.scrollY });
    };
    const onScroll = () => {
      saveScrollPosition(userId, boardScrollKey(mode), window.scrollY);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pagehide", persistSnapshot);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pagehide", persistSnapshot);
      if (getCachedAuthUser()?.id === userId) {
        persistSnapshot();
      }
    };
  }, [activeQuery, hydrated, mode, posts, query, searchScope, userId]);

  useEffect(() => {
    const refresh = () => {
      rotateReplyToneEpoch();
      void fetchPosts(activeQuery, searchScope);
    };
    window.addEventListener("treehole:refresh-board", refresh);
    return () => window.removeEventListener("treehole:refresh-board", refresh);
  }, [activeQuery, fetchPosts, searchScope]);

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
      rotateReplyToneEpoch();
      void fetchPosts(activeQuery, searchScope).finally(() => setPullRefreshing(false));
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
    if (layout === "centered") {
      const target = withReplyBox ? `/post/${post.public_no}?reply=1` : `/post/${post.public_no}`;
      if (userId) {
        saveBoardSnapshot(userId, mode, { query, activeQuery, searchScope, posts, scrollY: window.scrollY });
        saveScrollPosition(userId, boardScrollKey(mode), window.scrollY);
      }
      rememberReturnOrigin(userId, target, {
        href: mode === "favorites" ? "/favorites" : "/",
        labelKey: mode === "favorites" ? "返回关注" : "返回广场"
      });
      router.push(target);
      return;
    }
    setDetailReplyOpen(withReplyBox);
    setSelectedId(post.id);
  }

  return (
    <main
      className={
        layout === "centered"
          ? "mx-auto max-w-3xl overscroll-y-contain px-4 py-4 sm:px-6"
          : "mx-auto grid max-w-6xl overscroll-y-contain gap-5 px-4 py-4 sm:px-6 lg:grid-cols-[360px_1fr]"
      }
      onTouchStart={layout === "centered" ? startPull : undefined}
      onTouchMove={layout === "centered" ? movePull : undefined}
      onTouchEnd={layout === "centered" ? endPull : undefined}
      onTouchCancel={layout === "centered" ? cancelPull : undefined}
    >
      <section className="space-y-4">
        {pullDistance > 0 || pullRefreshing ? (
          <div className="flex justify-center py-1 text-xs text-ink/55" role="status">
            {pullRefreshing ? t("刷新中...") : pullDistance >= 60 ? t("松开刷新") : t("下拉刷新")}
          </div>
        ) : null}
        {title || description ? (
          <div className="flex items-start justify-between gap-3">
            <div>
              {title ? <h1 className="text-2xl font-semibold text-ink">{title}</h1> : null}
              {description ? <p className="mt-2 text-sm leading-6 text-ink/65">{description}</p> : null}
            </div>
          </div>
        ) : null}

        {showComposer && composerOpen ? (
          <ComposerDrawer title={t("写新树洞")} onClose={() => setComposerOpen(false)}>
            <PostComposer onCreated={handleCreated} surface="plain" draftKey="treehole:draft:new-post" />
          </ComposerDrawer>
        ) : null}

        <form onSubmit={submitSearch} className="flex flex-wrap items-center gap-2 rounded-md border border-ink/10 bg-panel/90 p-2 shadow-soft">
          {showComposer ? (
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
          ) : null}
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
          <button type="button" onClick={clearSearch} className="rounded-md px-2 py-1 text-xs font-medium text-ink/65 hover:bg-mist hover:text-ink">
            {t("清除搜索：{query}", { query: activeQuery })}
          </button>
        ) : null}

        {loading ? <p className="text-sm text-ink/60">{t("加载中...")}</p> : null}
        {error ? <p className="rounded-md bg-clay/10 p-3 text-sm text-clay">{error}</p> : null}
        {!loading && !error && posts.length === 0 ? (
          <EmptyState title={mode === "favorites" ? t("还没有关注") : t("还没有内容")} />
        ) : null}

        <div className="space-y-4">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              selected={post.id === selectedId}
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

      {layout === "split" ? (
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <PostDetailPanel
            postId={selectedId}
            onClose={() => setSelectedId(null)}
            onChanged={() => void fetchPosts(activeQuery, searchScope)}
            withOrigin={false}
          />
        </aside>
      ) : null}
    </main>
  );
}
