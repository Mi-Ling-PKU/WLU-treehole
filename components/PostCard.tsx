"use client";

import { MessageSquare } from "lucide-react";
import { DeleteButton } from "@/components/DeleteButton";
import { FavoriteButton } from "@/components/FavoriteButton";
import { PostReferences } from "@/components/PostReferences";
import { ReferenceText } from "@/components/ReferenceText";
import { ReportButton } from "@/components/ReportButton";
import { useLanguage } from "@/lib/i18n";
import type { PostSummary } from "@/lib/types";

export function PostCard({
  post,
  selected,
  onSelect,
  onReplySelect,
  onFavoriteChange,
  onFavoriteSuccess,
  onDeleted
}: {
  post: PostSummary;
  selected?: boolean;
  onSelect: () => void;
  onReplySelect?: () => void;
  onFavoriteChange?: (favorited: boolean, count: number) => void;
  onFavoriteSuccess?: (favorited: boolean, count: number) => void;
  onDeleted?: () => void;
}) {
  const { t, locale } = useLanguage();
  const formatter = new Intl.DateTimeFormat(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });

  return (
    <article
      onClick={(event) => {
        if ((event.target as HTMLElement).closest("button, a, input, textarea, select, label")) {
          return;
        }
        onSelect();
      }}
      className={`cursor-pointer rounded-md border bg-panel/90 p-4 shadow-soft ${selected ? "border-moss/55" : "border-ink/10"}`}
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
        <PostReferences references={post.references} currentPublicNo={post.public_no} withOrigin={false} />
        <ReferenceText
          content={post.content}
          currentPublicNo={post.public_no}
          className="mt-3 line-clamp-5 whitespace-pre-wrap text-base leading-7 text-ink"
          stopPropagation
          withOrigin={false}
        />
      </div>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-t border-ink/10 pt-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onReplySelect ?? onSelect}
            className="inline-flex items-center gap-1 rounded-md bg-mist px-2 py-1 text-xs font-medium text-ink/65 hover:text-ink"
          >
            <MessageSquare size={14} aria-hidden="true" />
            {t(post.reply_count === 1 ? "1 条回复" : "{count} 条回复", { count: post.reply_count })}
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
  );
}
