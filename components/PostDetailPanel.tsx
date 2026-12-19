"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDownAZ, ArrowUpAZ, MessageSquare, X } from "lucide-react";
import { CommentComposer } from "@/components/CommentComposer";
import { CommentList } from "@/components/CommentList";
import { ComposerDrawer } from "@/components/ComposerDrawer";
import { DeleteButton } from "@/components/DeleteButton";
import { EmptyState } from "@/components/EmptyState";
import { FavoriteButton } from "@/components/FavoriteButton";
import { PostReferences } from "@/components/PostReferences";
import { ReferenceText } from "@/components/ReferenceText";
import { ReportButton } from "@/components/ReportButton";
import { getPostDetail } from "@/lib/data";
import { getGuestName } from "@/lib/anonymousNames";
import { useLanguage } from "@/lib/i18n";
import { historyEntryKey, readReturnAnchor, scrollToPostAnchor } from "@/lib/navigation";
import type { CommentView, PostDetail } from "@/lib/types";
import { useAuthUser } from "@/lib/use-auth";

export function PostDetailPanel({
  postId,
  initialReplyOpen = false,
  onClose,
  onChanged,
  onPostDeleted,
  withOrigin = true
}: {
  postId: string | null;
  initialReplyOpen?: boolean;
  onClose?: () => void;
  onChanged?: () => void;
  onPostDeleted?: () => void;
  withOrigin?: boolean;
}) {
  const { t, locale } = useLanguage();
  const { user } = useAuthUser();
  const formatter = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
  const [detail, setDetail] = useState<PostDetail | null>(null);
  const [replyingTo, setReplyingTo] = useState<CommentView | null>(null);
  const [replyOpen, setReplyOpen] = useState(initialReplyOpen);
  const [replySort, setReplySort] = useState<"asc" | "desc">("asc");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const restoredAnchorEntryRef = useRef<string | null>(null);

  const loadDetail = useCallback(async (options?: { silent?: boolean }) => {
    if (!postId) {
      setDetail(null);
      return;
    }

    const silent = options?.silent ?? false;
    if (!silent) {
      setLoading(true);
    }
    setError(null);

    try {
      setDetail(await getPostDetail(postId));
    } catch (loadError) {
      if (!silent) {
        setError(loadError instanceof Error ? loadError.message : t("加载失败，请重试。"));
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [postId, t]);

  useEffect(() => {
    setReplyingTo(null);
    setReplyOpen(initialReplyOpen);
    setReplySort("asc");
    loadDetail();
  }, [initialReplyOpen, loadDetail]);

  useEffect(() => {
    if (!detail || !postId || !user) {
      return;
    }
    const entryKey = historyEntryKey();
    if (restoredAnchorEntryRef.current === entryKey) {
      return;
    }
    restoredAnchorEntryRef.current = entryKey;
    const anchor = readReturnAnchor(user.id);
    if (!anchor || !scrollToPostAnchor(anchor)) {
      window.scrollTo(0, 0);
    }
  }, [detail, postId, user]);

  async function refreshAll() {
    await loadDetail({ silent: true });
    onChanged?.();
  }

  function insertOptimisticReply(content: string, replyTarget: CommentView | null): string | null {
    if (!detail || !user) {
      return null;
    }
    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const now = new Date().toISOString();
    const nextSequence = Math.max(0, ...detail.comments.map((comment) => comment.sequence)) + 1;
    const existingParticipant = detail.participants.find((participant) => participant.user_id === user.id);
    let participants = detail.participants;
    let authorName = existingParticipant?.display_name;
    let authorSequence = existingParticipant?.sequence;
    if (!existingParticipant) {
      const nextParticipantSequence = Math.max(0, ...detail.participants.map((participant) => participant.sequence)) + 1;
      authorName = getGuestName(nextParticipantSequence - 1);
      authorSequence = nextParticipantSequence;
      participants = [
        ...detail.participants,
        {
          post_id: detail.post.id,
          user_id: user.id,
          display_name: authorName,
          sequence: nextParticipantSequence,
          created_at: now
        }
      ];
    }
    const optimisticComment: CommentView = {
      id: tempId,
      post_id: detail.post.id,
      sequence: nextSequence,
      author_id: user.id,
      reply_to_comment_id: replyTarget?.id ?? null,
      content,
      status: "active",
      tag: null,
      report_count: 0,
      created_at: now,
      updated_at: now,
      author_name: authorName ?? "Unknown",
      author_sequence: authorSequence ?? 0,
      reply_to_sequence: replyTarget?.sequence ?? null,
      reply_to_author_name: replyTarget?.author_name ?? null,
      reply_to_content: replyTarget?.content ?? null,
      references: []
    };
    setDetail((current) =>
      current
        ? {
            ...current,
            participants,
            post: { ...current.post, reply_count: current.post.reply_count + 1 },
            comments: [...current.comments, optimisticComment]
          }
        : current
    );
    return tempId;
  }

  function removeOptimisticReply(tempId: string | null) {
    if (!tempId) {
      return;
    }
    setDetail((current) => {
      if (!current || !current.comments.some((comment) => comment.id === tempId)) {
        return current;
      }
      return {
        ...current,
        post: { ...current.post, reply_count: Math.max(0, current.post.reply_count - 1) },
        comments: current.comments.filter((comment) => comment.id !== tempId)
      };
    });
  }

  async function handleReplyCreated(nextDetail: PostDetail | null) {
    setReplyOpen(false);
    setReplyingTo(null);
    if (nextDetail) {
      setDetail(nextDetail);
    } else {
      await loadDetail({ silent: true });
    }
  }

  function updateFavorite(favorited: boolean, count: number) {
    setDetail((current) =>
      current ? { ...current, post: { ...current.post, is_favorited: favorited, favorite_count: count } } : current
    );
  }

  async function handlePostDeleted() {
    onClose?.();
    onChanged?.();
    onPostDeleted?.();
  }

  function openPostReply() {
    setReplyingTo(null);
    setReplyOpen(true);
  }

  function openCommentReply(comment: CommentView) {
    setReplyingTo(comment);
    setReplyOpen(true);
  }

  const replyPreview = replyingTo ? (
    <article className="rounded-md border border-ink/10 bg-paper p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-ink">{t(replyingTo.author_name)}</span>
        <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-moss">#{replyingTo.sequence}</span>
      </div>
      <ReferenceText
        content={replyingTo.content}
        currentPublicNo={detail?.post.public_no ?? 0}
        className="whitespace-pre-wrap text-base leading-7 text-ink"
        withOrigin={withOrigin}
        allowedReferenceNos={replyingTo.references.map((reference) => reference.public_no)}
        sourcePostId={detail?.post.id}
      />
    </article>
  ) : detail ? (
    <article className="rounded-md border border-ink/10 bg-paper p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-ink">{t("洞主")}</span>
        <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-moss">#{detail.post.public_no}</span>
      </div>
      <ReferenceText
        content={detail.post.content}
        currentPublicNo={detail.post.public_no}
        className="whitespace-pre-wrap text-base leading-7 text-ink"
        withOrigin={withOrigin}
        allowedReferenceNos={detail.post.references.map((reference) => reference.public_no)}
        sourcePostId={detail.post.id}
      />
    </article>
  ) : null;

  if (!postId) {
    return (
      <div className="rounded-md border border-dashed border-ink/20 bg-panel/90 p-8 text-center text-sm text-ink/55">
        {t("选择一条树洞")}
      </div>
    );
  }

  if (loading) {
    return <div className="rounded-md border border-ink/10 bg-panel/90 p-4 text-sm text-ink/60">{t("加载中...")}</div>;
  }

  if (error) {
    return <p className="rounded-md bg-clay/10 p-3 text-sm text-clay">{error}</p>;
  }

  if (!detail) {
    return <EmptyState title={t("没有找到这个树洞")} />;
  }

  const sortedComments = [...detail.comments].sort((a, b) =>
    replySort === "asc" ? a.sequence - b.sequence : b.sequence - a.sequence
  );
  const writeReplyButton = (
    <div className="rounded-md bg-panel/90">
      <button
        type="button"
        onClick={openPostReply}
        className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-md bg-moss/[0.12] px-4 text-base font-medium text-moss transition-colors duration-150 hover:bg-moss/[0.18] active:bg-moss/[0.24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
      >
        <MessageSquare size={18} aria-hidden="true" />
        {t("写回复")}
      </button>
    </div>
  );

  return (
    <section className="space-y-5">
      <article
        data-post-id={detail.post.id}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("button, a, input, textarea, select, label")) {
            return;
          }
          openPostReply();
        }}
        className="cursor-pointer rounded-md border border-ink/10 bg-panel/90 p-5 shadow-soft"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-ink">{t("洞主")}</span>
            <h1 className="text-lg font-semibold text-moss">#{detail.post.public_no}</h1>
            {detail.post.status === "folded" ? (
              <span className="rounded-md bg-clay/10 px-2 py-1 text-xs font-medium text-clay">{t("已折叠")}</span>
            ) : null}
          </div>
          <div className="flex items-center gap-2 text-xs text-ink/55">
            {formatter.format(new Date(detail.post.created_at))}
            {onClose ? (
              <button type="button" onClick={onClose} className="rounded-md p-1 hover:bg-mist hover:text-ink" title={t("关闭")}>
                <X size={14} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
        <PostReferences
          references={detail.post.references}
          currentPublicNo={detail.post.public_no}
          withOrigin={withOrigin}
          sourcePostId={detail.post.id}
        />
        <div
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openPostReply();
            }
          }}
          className={`${detail.post.references.length ? "mt-3" : "mt-4"} block w-full cursor-pointer text-left`}
        >
          <ReferenceText
            content={detail.post.content}
            currentPublicNo={detail.post.public_no}
            className="whitespace-pre-wrap text-base leading-7 text-ink"
            stopPropagation
            withOrigin={withOrigin}
            allowedReferenceNos={detail.post.references.map((reference) => reference.public_no)}
            sourcePostId={detail.post.id}
          />
        </div>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-t border-ink/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openPostReply}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink/55 hover:bg-mist hover:text-ink"
            >
              <MessageSquare size={14} aria-hidden="true" />
              {t("回复")}
            </button>
            <FavoriteButton
              postId={detail.post.id}
              count={detail.post.favorite_count}
              initialFavorited={detail.post.is_favorited}
              onChange={updateFavorite}
            />
          </div>
          <div className="flex items-start gap-2">
            <DeleteButton
              targetType="post"
              targetId={detail.post.id}
              authorId={detail.post.author_id}
              onDeleted={handlePostDeleted}
            />
            <ReportButton targetType="post" targetId={detail.post.id} authorId={detail.post.author_id} />
          </div>
        </div>
      </article>

      {replyOpen && replyPreview ? (
        <ComposerDrawer
          title={t("写回复")}
          preview={replyPreview}
          onClose={() => {
            setReplyOpen(false);
            setReplyingTo(null);
          }}
        >
          <CommentComposer
            postId={detail.post.id}
            replyingTo={replyingTo}
            onCancelReply={() => {
              setReplyOpen(false);
              setReplyingTo(null);
            }}
            onOptimistic={insertOptimisticReply}
            onCreated={handleReplyCreated}
            onFailed={removeOptimisticReply}
            surface="plain"
            draftKey={`treehole:draft:reply:${detail.post.id}:${replyingTo?.id ?? "post"}`}
          />
        </ComposerDrawer>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-1.5 text-base font-semibold text-ink">
            <MessageSquare size={16} aria-hidden="true" />
            {t(detail.comments.length === 1 ? "1 条回复" : "{count} 条回复", { count: detail.comments.length })}
          </h2>
          <button
            type="button"
            onClick={() => setReplySort((value) => (value === "asc" ? "desc" : "asc"))}
            className="inline-flex items-center gap-1 rounded-md border border-ink/15 px-2 py-1 text-xs font-semibold text-ink/75 hover:bg-mist hover:text-ink"
          >
            {replySort === "asc" ? <ArrowDownAZ size={14} aria-hidden="true" /> : <ArrowUpAZ size={14} aria-hidden="true" />}
            {replySort === "asc" ? t("顺序") : t("逆序")}
          </button>
        </div>
        {replySort === "desc" ? writeReplyButton : null}
        {detail.comments.length === 0 ? <EmptyState title={t("还没有回复")} /> : null}
        <CommentList
          comments={sortedComments}
          postId={detail.post.id}
          postAuthorId={detail.post.author_id}
          currentPublicNo={detail.post.public_no}
          onReply={openCommentReply}
          onDeleted={refreshAll}
          withOrigin={withOrigin}
        />
        {replySort === "asc" ? writeReplyButton : null}
      </section>
    </section>
  );
}
