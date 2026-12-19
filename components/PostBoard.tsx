"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, RotateCcw, Search, Settings2 } from "lucide-react";
import { ComposerDrawer } from "@/components/ComposerDrawer";
import { EmptyState } from "@/components/EmptyState";
import { PostCard } from "@/components/PostCard";
import { PostComposer } from "@/components/PostComposer";
import { PostDetailPanel } from "@/components/PostDetailPanel";
import { listPosts } from "@/lib/data";
import type { SearchScope } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";
import { readBoardSnapshot, rememberReturnOrigin, saveBoardSnapshot } from "@/lib/navigation";
import type { PostSummary } from "@/lib/types";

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
  const [hydrated, setHydrated] = useState(false);
  const skipNextLoadRef = useRef(false);
  const scrollYRef = useRef(0);
  const removedFavoritesRef = useRef(new Map<string, { post: PostSummary; index: number }>());
  const composerOpen = controlledComposerOpen ?? internalComposerOpen;
  const setComposerOpen = onComposerOpenChange ?? setInternalComposerOpen;

  const loadPosts = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const nextPosts = await listPosts(activeQuery ? "search" : mode, activeQuery, searchScope);
      setPosts(nextPosts);
      setSelectedId((current) => {
        if (current && nextPosts.some((post) => post.id === current)) {
          return current;
        }
        return layout === "split" ? nextPosts[0]?.id ?? null : null;
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("加载失败，请重试。"));
    } finally {
      setLoading(false);
    }
  }, [activeQuery, layout, mode, searchScope, t]);

  useEffect(() => {
    const snapshot = readBoardSnapshot(mode);
    if (snapshot) {
      setQuery(snapshot.query);
      setActiveQuery(snapshot.activeQuery);
      setSearchScope(snapshot.searchScope);
      setPosts(snapshot.posts);
      setLoading(false);
      scrollYRef.current = snapshot.scrollY;
      skipNextLoadRef.current = true;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => window.scrollTo(0, snapshot.scrollY));
      });
      void listPosts(snapshot.activeQuery ? "search" : mode, snapshot.activeQuery, snapshot.searchScope)
        .then((nextPosts) => setPosts(nextPosts))
        .catch(() => {
          // Keep the restored list visible; explicit refresh will surface errors.
        });
    }
    setHydrated(true);
  }, [mode]);

  useEffect(() => {
    if (!hydrated || skipNextLoadRef.current) {
      skipNextLoadRef.current = false;
      return;
    }
    void loadPosts();
  }, [hydrated, loadPosts]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    const persist = () => {
      saveBoardSnapshot(mode, {
        query,
        activeQuery,
        searchScope,
        posts,
        scrollY: scrollYRef.current || window.scrollY
      });
    };
    persist();
    let frame = 0;
    const onScroll = () => {
      scrollYRef.current = window.scrollY;
      if (frame) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        persist();
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) {
        cancelAnimationFrame(frame);
      }
    };
  }, [activeQuery, hydrated, mode, posts, query, searchScope]);

  function submitSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setActiveQuery(query.trim());
  }

  function clearSearch() {
    setQuery("");
    setActiveQuery("");
  }

  function updatePostFavorite(postId: string, favorited: boolean, count: number) {
    setPosts((current) => {
      const index = current.findIndex((post) => post.id === postId);
      if (mode === "favorites" && activeQuery === "" && !favorited && index >= 0) {
        removedFavoritesRef.current.set(postId, { post: current[index], index });
        return current.filter((post) => post.id !== postId);
      }
      if (mode === "favorites" && activeQuery === "" && favorited) {
        const removed = removedFavoritesRef.current.get(postId);
        if (removed) {
          removedFavoritesRef.current.delete(postId);
          const rest = current.filter((post) => post.id !== postId);
          const next = { ...removed.post, is_favorited: favorited, favorite_count: count };
          return [...rest.slice(0, removed.index), next, ...rest.slice(removed.index)];
        }
      }
      return current.map((post) =>
        post.id === postId ? { ...post, is_favorited: favorited, favorite_count: count } : post
      );
    });
  }

  async function handleCreated() {
    setComposerOpen(false);
    await loadPosts();
  }

  function openPost(post: PostSummary, withReplyBox = false) {
    if (layout === "centered") {
      const target = withReplyBox ? `/post/${post.public_no}?reply=1` : `/post/${post.public_no}`;
      scrollYRef.current = window.scrollY;
      saveBoardSnapshot(mode, { query, activeQuery, searchScope, posts, scrollY: window.scrollY });
      rememberReturnOrigin(target, {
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
    <main className={layout === "centered" ? "mx-auto max-w-3xl px-4 py-4 sm:px-6" : "mx-auto grid max-w-6xl gap-5 px-4 py-4 sm:px-6 lg:grid-cols-[360px_1fr]"}>
      <section className="space-y-4">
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
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-moss text-onmoss hover:bg-moss/90"
              aria-label={t("发布树洞")}
              title={t("发布树洞")}
            >
              <Plus size={22} aria-hidden="true" />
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
                  }}
                  className={`block w-full rounded-md px-3 py-2 text-left ${searchScope === "all" ? "bg-mist text-ink" : "text-ink/65 hover:bg-mist hover:text-ink"}`}
                >
                  {t("搜索树洞和回复")}
                </button>
              </div>
            ) : null}
          </div>
          <button
            type="button"
            onClick={loadPosts}
            disabled={loading}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-ink/10 bg-panel text-ink/70 hover:bg-mist hover:text-ink disabled:opacity-50"
            aria-label={t("刷新")}
            title={t("刷新")}
          >
            <RotateCcw size={16} aria-hidden="true" />
          </button>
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
              onDeleted={loadPosts}
            />
          ))}
        </div>
      </section>

      {layout === "split" ? (
        <aside className="lg:sticky lg:top-6 lg:self-start">
          <PostDetailPanel postId={selectedId} onClose={() => setSelectedId(null)} onChanged={loadPosts} withOrigin={false} />
        </aside>
      ) : null}
    </main>
  );
}
