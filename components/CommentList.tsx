"use client";

import { MessageSquare } from "lucide-react";
import { DeleteButton } from "@/components/DeleteButton";
import { PostReferences } from "@/components/PostReferences";
import { ReferenceText } from "@/components/ReferenceText";
import { ReportButton } from "@/components/ReportButton";
import { useLanguage } from "@/lib/i18n";
import { replyAuthorSurface, replyAuthorTone } from "@/lib/reply-colors";
import type { CommentView } from "@/lib/types";

const formatter = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});

export function CommentList({
  comments,
  postId,
  postAuthorId,
  onReply,
  onDeleted,
  currentPublicNo,
  highlightedCommentId
}: {
  comments: CommentView[];
  postId: string;
  postAuthorId: string;
  onReply: (comment: CommentView) => void;
  onDeleted?: () => void;
  currentPublicNo: number;
  highlightedCommentId?: string | null;
}) {
  const { t } = useLanguage();

  return (
    <div className="space-y-3">
      {comments.map((comment) => (
        <article
          id={`comment-${comment.id}`}
          key={comment.id}
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("button, a, input, textarea, select, label")) {
              return;
            }
            onReply(comment);
          }}
          className={`scroll-mt-14 cursor-pointer rounded-md border p-4 transition-colors ${
            comment.id === highlightedCommentId
              ? "border-moss/50 ring-2 ring-moss/15"
              : "border-ink/10 target:border-moss/50 target:ring-2 target:ring-moss/15"
          } ${
            replyAuthorSurface(postId, comment.author_id, postAuthorId, comment.author_sequence) || "bg-panel dark:bg-panel/90"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-md px-2 py-1 text-xs font-semibold ${replyAuthorTone(postId, comment.author_id, postAuthorId, comment.author_sequence)}`}>
                {t(comment.author_name)}
              </span>
              <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-moss">#{comment.sequence}</span>
              {comment.status === "folded" ? (
                <span className="rounded-md bg-clay/10 px-2 py-1 text-xs font-medium text-clay">{t("已折叠")}</span>
              ) : null}
            </div>
            <span className="text-xs text-ink/55">{formatter.format(new Date(comment.created_at))}</span>
          </div>
          {comment.reply_to_comment_id && comment.reply_to_content && comment.reply_to_sequence ? (
            <a
              href={`#comment-${comment.reply_to_comment_id}`}
              className="group mt-3 block rounded-r-md border-l-2 border-moss/45 bg-mist/45 py-2 pl-3 pr-3 transition-colors hover:border-moss hover:bg-mist/75"
              aria-label={t("查看被回复的评论：{author} #{sequence}", {
                author: comment.reply_to_author_name ? t(comment.reply_to_author_name) : t("未知用户"),
                sequence: comment.reply_to_sequence
              })}
            >
              <span className="mb-1 flex items-center gap-1 text-xs font-medium text-ink/50 group-hover:text-moss">
                <MessageSquare size={12} aria-hidden="true" />
                {t("回复 {author} #{sequence}", {
                  author: comment.reply_to_author_name ? t(comment.reply_to_author_name) : t("Unknown"),
                  sequence: comment.reply_to_sequence
                })}
              </span>
              <span className="block whitespace-pre-wrap break-words text-sm leading-6 text-ink/65">{comment.reply_to_content}</span>
            </a>
          ) : comment.reply_to_comment_id ? (
            <div className="mt-3 rounded-r-md border-l-2 border-ink/15 bg-mist/30 py-2 pr-3 pl-3 text-sm text-ink/55">{t("引用的回复已删除")}</div>
          ) : null}
          <PostReferences references={comment.references} currentPublicNo={currentPublicNo} />
          <div
            role="button"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onReply(comment);
              }
            }}
            className={`${comment.reply_to_comment_id || comment.references?.length ? "mt-2" : "mt-3"} block w-full cursor-pointer text-left`}
          >
            <ReferenceText
              content={comment.content}
              currentPublicNo={currentPublicNo}
              className="whitespace-pre-wrap text-base leading-7 text-ink"
              stopPropagation
              allowedReferenceNos={comment.references.map((reference) => reference.public_no)}
              sourcePostId={postId}
            />
          </div>
          <div className="mt-3 flex flex-wrap items-start justify-between gap-2 border-t border-ink/10 pt-3">
            <button
              type="button"
              onClick={() => onReply(comment)}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink/55 hover:bg-mist hover:text-ink"
            >
              <MessageSquare size={14} aria-hidden="true" />
              {t("回复")}
            </button>
            <div className="flex items-start gap-2">
              <DeleteButton targetType="comment" targetId={comment.id} authorId={comment.author_id} onDeleted={onDeleted} />
              <ReportButton targetType="comment" targetId={comment.id} authorId={comment.author_id} />
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
