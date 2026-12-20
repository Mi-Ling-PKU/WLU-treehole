"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { MessageSquare } from "lucide-react";
import { DeleteButton } from "@/components/DeleteButton";
import { FavoriteButton } from "@/components/FavoriteButton";
import { PostReferences } from "@/components/PostReferences";
import { ReferenceText } from "@/components/ReferenceText";
import { ReportButton } from "@/components/ReportButton";
import { getCachedAuthUser } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";
import { readReplyScrollPosition, saveReplyScrollPosition } from "@/lib/navigation";
import { replyAuthorSurface, replyAuthorTone, replyFadeFor, type ReplyFade } from "@/lib/reply-colors";
import type { PostSummary } from "@/lib/types";

export function PostCard({
  post,
  onSelect,
  onReplySelect,
  onFavoriteChange,
  onFavoriteSuccess,
  onDeleted,
  searchQuery
}: {
  post: PostSummary;
  onSelect: () => void;
  onReplySelect?: () => void;
  onFavoriteChange?: (favorited: boolean, count: number) => void;
  onFavoriteSuccess?: (favorited: boolean, count: number) => void;
  onDeleted?: () => void;
  searchQuery?: string;
}) {
  const { t, locale } = useLanguage();
  const repliesById = useMemo(
    () => new Map(post.reply_previews?.map((reply) => [reply.id, reply])),
    [post.reply_previews]
  );
  const stripRef = useRef<HTMLDivElement>(null);
  const [replyFade, setReplyFade] = useState<ReplyFade>("none");
  const previousSearchQueryRef = useRef<string | null>(null);
  const userId = getCachedAuthUser()?.id ?? "";
  const normalizedSearchQuery = searchQuery?.trim().toLowerCase() ?? "";
  const postContentMatches = normalizedSearchQuery.length > 0 && post.content.toLowerCase().includes(normalizedSearchQuery);
  const formatter = new Intl.DateTimeFormat(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) {
      setReplyFade("none");
      return;
    }
    const update = () => {
      setReplyFade(replyFadeFor(strip.scrollLeft, strip.scrollWidth, strip.clientWidth));
    };
    update();
    strip.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(strip);
    window.addEventListener("resize", update);
    return () => {
      strip.removeEventListener("scroll", update);
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [post.reply_previews]);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip) {
      return;
    }
    strip.style.paddingRight = "";
    const queryChanged = previousSearchQueryRef.current !== normalizedSearchQuery;
    previousSearchQueryRef.current = normalizedSearchQuery;
    if (queryChanged) {
      const saved = userId ? readReplyScrollPosition(userId, post.id, normalizedSearchQuery) : null;
      if (saved !== null) {
        const maxScroll = strip.scrollWidth - strip.clientWidth;
        if (saved > maxScroll) {
          const paddingRight = Number.parseFloat(getComputedStyle(strip).paddingRight) || 0;
          strip.style.paddingRight = `${paddingRight + Math.ceil(saved - maxScroll)}px`;
        }
        strip.scrollLeft = saved;
        return;
      }
      strip.scrollLeft = 0;
    }
    if (!normalizedSearchQuery || postContentMatches) {
      return;
    }
    const firstMatch = post.reply_previews?.find((reply) =>
      reply.content.toLowerCase().includes(normalizedSearchQuery)
    );
    if (!firstMatch) {
      return;
    }
    const button = Array.from(strip.querySelectorAll<HTMLButtonElement>("button[data-reply-id]")).find(
      (item) => item.dataset.replyId === firstMatch.id
    );
    if (!button) {
      return;
    }
    const paddingLeft = Number.parseFloat(getComputedStyle(strip).paddingLeft) || 0;
    const targetScrollLeft =
      strip.scrollLeft + button.getBoundingClientRect().left - strip.getBoundingClientRect().left - paddingLeft;
    const extraTrailingSpace = targetScrollLeft - (strip.scrollWidth - strip.clientWidth);
    if (extraTrailingSpace > 0) {
      const paddingRight = Number.parseFloat(getComputedStyle(strip).paddingRight) || 0;
      strip.style.paddingRight = `${paddingRight + Math.ceil(extraTrailingSpace)}px`;
    }
    strip.scrollLeft = Math.min(Math.max(0, targetScrollLeft), strip.scrollWidth - strip.clientWidth);
    if (userId) {
      saveReplyScrollPosition(userId, post.id, normalizedSearchQuery, strip.scrollLeft);
    }
  }, [normalizedSearchQuery, post.content, post.id, post.reply_previews, postContentMatches, userId]);

  useEffect(() => {
    const strip = stripRef.current;
    if (!strip || !userId) {
      return;
    }
    const save = () => {
      saveReplyScrollPosition(userId, post.id, normalizedSearchQuery, strip.scrollLeft);
    };
    strip.addEventListener("scroll", save, { passive: true });
    return () => {
      strip.removeEventListener("scroll", save);
    };
  }, [normalizedSearchQuery, post.id, userId]);

  return (
    <div>
      <article
        data-post-id={post.id}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button, a, input, textarea, select, label")) {
            return;
          }
          onSelect();
        }}
        className="cursor-pointer rounded-md border border-ink/10 bg-panel/90 p-4 shadow-soft"
      >
      <div
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onSelect();
          }
        }}
        className="block w-full cursor-pointer text-left"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-semibold text-moss">#{post.public_no}</span>
          <span className="inline-flex items-center gap-1 text-xs text-ink/55">
            {formatter.format(new Date(post.created_at))}
          </span>
        </div>
        <PostReferences
          references={post.references}
          currentPublicNo={post.public_no}
          withOrigin={false}
          sourcePostId={post.id}
        />
        <ReferenceText
          content={post.content}
          currentPublicNo={post.public_no}
          className="mt-3 line-clamp-5 whitespace-pre-wrap text-base leading-7 text-ink"
          stopPropagation
          withOrigin={false}
          allowedReferenceNos={post.references.map((reference) => reference.public_no)}
          sourcePostId={post.id}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-t border-ink/10 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReplySelect ?? onSelect}
            aria-label={t(post.reply_count === 1 ? "1 条回复" : "{count} 条回复", { count: post.reply_count })}
            className="inline-flex items-center gap-1 rounded-md bg-mist px-2 py-1 text-xs font-medium text-ink/65 hover:text-ink"
          >
            <MessageSquare size={14} aria-hidden="true" />
            {post.reply_count}
          </button>
          {post.status === "folded" ? (
            <span className="rounded-md bg-clay/10 px-2 py-1 text-xs font-medium text-clay">{t("已折叠")}</span>
          ) : null}
          <div className="flex items-center gap-2">
            <FavoriteButton
              postId={post.id}
              count={post.favorite_count}
              initialFavorited={post.is_favorited}
              onChange={onFavoriteChange}
              onSuccess={onFavoriteSuccess}
            />
          </div>
        </div>
        <div className="flex items-start gap-2">
          <DeleteButton targetType="post" targetId={post.id} authorId={post.author_id} onDeleted={onDeleted} />
          <ReportButton targetType="post" targetId={post.id} authorId={post.author_id} />
        </div>
      </div>
      </article>
      {post.reply_previews?.length ? (
        <div className="mt-2 w-full">
          <div
            ref={stripRef}
            className={`reply-strip -mx-2.5 flex flex-nowrap overflow-x-auto px-2.5 pb-1 ${replyFade === "none" ? "" : `reply-fade-${replyFade}`}`}
          >
            {post.reply_previews.map((reply, index) => {
              const parent = reply.reply_to_comment_id ? repliesById.get(reply.reply_to_comment_id) : null;
              return (
                <button
                  key={reply.id}
                  type="button"
                  data-reply-id={reply.id}
                  onClick={onSelect}
                  aria-label={`${t("查看树洞")} #${post.public_no}`}
                  className={`relative w-52 shrink-0 self-start rounded-md border p-2 text-left transition-colors ${
                    normalizedSearchQuery && reply.content.toLowerCase().includes(normalizedSearchQuery)
                      ? "z-10 border-moss/70 ring-2 ring-moss/25"
                      : "border-ink/10 hover:z-10 hover:border-ink/25"
                  } ${
                    replyAuthorSurface(post.id, reply.author_id, post.author_id, reply.author_sequence) || "bg-panel/90"
                  } ${index > 0 ? "-ml-2" : ""}`}
                >
                  <span className="flex items-center gap-1.5">
                    <span
                      className={`max-w-[8rem] truncate rounded px-1.5 py-0.5 text-[11px] font-semibold ${replyAuthorTone(
                        post.id,
                        reply.author_id,
                        post.author_id,
                        reply.author_sequence
                      )}`}
                    >
                      {t(reply.author_name)}
                    </span>
                    <span className="shrink-0 text-[11px] text-ink/45">#{reply.sequence}</span>
                  </span>
                  {parent && (
                    <span className="mt-1.5 block truncate border-l-2 border-moss/50 pl-1.5 pr-1 text-xs leading-4 text-ink/60">
                      #{parent.sequence} {parent.content}
                    </span>
                  )}
                  <span className="mt-1.5 line-clamp-3 whitespace-pre-wrap break-words text-sm leading-6 text-ink/80">
                    {reply.content}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
