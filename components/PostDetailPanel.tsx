"use client";

import { useCallback, useEffect, useState } from "react";
import { ArrowDownAZ, ArrowUpAZ, Clock, MessageSquareReply, X } from "lucide-react";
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
import { useLanguage } from "@/lib/i18n";
import type { CommentView, PostDetail } from "@/lib/types";

export function PostDetailPanel({
  postId,
  initialReplyOpen = false,
  onClose,
  onChanged,
  withOrigin = true
}: {
  postId: string | null;
  initialReplyOpen?: boolean;
  onClose?: () => void;
  onChanged?: () => void;
  withOrigin?: boolean;
}) {
  const { t, locale } = useLanguage();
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

  const loadDetail = useCallback(async () => {
    if (!postId) {
      setDetail(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      setDetail(await getPostDetail(postId));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("加载失败，请重试。"));
    } finally {
      setLoading(false);
    }
  }, [postId, t]);

  useEffect(() => {
    setReplyingTo(null);
    setReplyOpen(initialReplyOpen);
    setReplySort("asc");
    loadDetail();
  }, [initialReplyOpen, loadDetail]);

  async function refreshAll() {
    await loadDetail();
    onChanged?.();
  }

  async function handleReplyCreated() {
    setReplyOpen(false);
    setReplyingTo(null);
    await refreshAll();
  }

  async function handlePostDeleted() {
    onClose?.();
    onChanged?.();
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
        <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-moss">{t(replyingTo.author_name)}</span>
        <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-moss">#{replyingTo.sequence}</span>
      </div>
      <ReferenceText
        content={replyingTo.content}
        currentPublicNo={detail?.post.public_no ?? 0}
        className="whitespace-pre-wrap text-base leading-7 text-ink"
        withOrigin={withOrigin}
      />
    </article>
  ) : detail ? (
    <article className="rounded-md border border-ink/10 bg-paper p-4">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-moss">{t("洞主")}</span>
        <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-moss">#{detail.post.public_no}</span>
      </div>
      <ReferenceText
        content={detail.post.content}
        currentPublicNo={detail.post.public_no}
        className="whitespace-pre-wrap text-base leading-7 text-ink"
        withOrigin={withOrigin}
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

  return (
    <section className="space-y-5">
      <article className="rounded-md border border-ink/10 bg-panel/90 p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-mist px-2 py-1 text-xs font-semibold text-moss">{t("洞主")}</span>
            <h1 className="text-lg font-semibold text-moss">#{detail.post.public_no}</h1>
            {detail.post.status === "folded" ? (
              <span className="rounded-md bg-clay/10 px-2 py-1 text-xs font-medium text-clay">{t("已折叠")}</span>
            ) : null}
          </div>
          <div className="flex items-center gap-2 text-xs text-ink/55">
            <Clock size={14} aria-hidden="true" />
            {formatter.format(new Date(detail.post.created_at))}
            {onClose ? (
              <button type="button" onClick={onClose} className="rounded-md p-1 hover:bg-mist hover:text-ink" title={t("关闭")}>
                <X size={14} aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
        <PostReferences references={detail.post.references} currentPublicNo={detail.post.public_no} withOrigin={withOrigin} />
        <div
          role="button"
          tabIndex={0}
          onClick={openPostReply}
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
          />
        </div>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-3 border-t border-ink/10 pt-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openPostReply}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink/55 hover:bg-mist hover:text-ink"
            >
              <MessageSquareReply size={14} aria-hidden="true" />
              {t("回复")}
            </button>
            <FavoriteButton
              postId={detail.post.id}
              count={detail.post.favorite_count}
              initialFavorited={detail.post.is_favorited}
              onChanged={refreshAll}
            />
            {detail.post.is_favorited ? <span className="hidden text-xs font-medium text-black dark:text-white sm:inline">{t("已关注")}</span> : null}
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
            onCreated={handleReplyCreated}
            surface="plain"
            draftKey={`treehole:draft:reply:${detail.post.id}:${replyingTo?.id ?? "post"}`}
          />
        </ComposerDrawer>
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink">{t("回复 {count}", { count: detail.comments.length })}</h2>
          <button
            type="button"
            onClick={() => setReplySort((value) => (value === "asc" ? "desc" : "asc"))}
            className="inline-flex items-center gap-1 rounded-md border border-ink/15 px-2 py-1 text-xs font-semibold text-ink/75 hover:bg-mist hover:text-ink"
          >
            {replySort === "asc" ? <ArrowDownAZ size={14} aria-hidden="true" /> : <ArrowUpAZ size={14} aria-hidden="true" />}
            {replySort === "asc" ? t("顺序") : t("逆序")}
          </button>
        </div>
        {detail.comments.length === 0 ? <EmptyState title={t("还没有回复")} /> : null}
        <CommentList
          comments={sortedComments}
          currentPublicNo={detail.post.public_no}
          onReply={openCommentReply}
          onDeleted={refreshAll}
          withOrigin={withOrigin}
        />
      </section>
    </section>
  );
}
