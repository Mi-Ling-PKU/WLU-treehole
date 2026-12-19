"use client";

import { useEffect, useState } from "react";
import { Send, X } from "lucide-react";
import { createComment } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";
import type { CommentView, PostDetail } from "@/lib/types";

export function CommentComposer({
  postId,
  replyingTo,
  onCancelReply,
  onOptimistic,
  onCreated,
  onFailed,
  surface = "card",
  draftKey
}: {
  postId: string;
  replyingTo: CommentView | null;
  onCancelReply: () => void;
  onOptimistic?: (content: string, replyTo: CommentView | null) => string | null;
  onCreated: (detail: PostDetail | null) => void;
  onFailed?: (tempId: string | null) => void;
  surface?: "card" | "plain";
  draftKey?: string;
}) {
  const { t } = useLanguage();
  const [content, setContent] = useState("");
  const [loadedDraftKey, setLoadedDraftKey] = useState<string | null>(draftKey ?? null);
  const [status, setStatus] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!draftKey) {
      setLoadedDraftKey(null);
      return;
    }

    setContent(window.localStorage.getItem(draftKey) ?? "");
    setLoadedDraftKey(draftKey);
  }, [draftKey]);

  useEffect(() => {
    if (!draftKey || loadedDraftKey !== draftKey) {
      return;
    }

    if (content) {
      window.localStorage.setItem(draftKey, content);
    } else {
      window.localStorage.removeItem(draftKey);
    }
  }, [content, draftKey, loadedDraftKey]);

  async function submitComment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!content.trim()) {
      setStatus(t("写点内容再回复。"));
      return;
    }

    setSubmitting(true);
    setStatus(null);
    const text = content.trim();
    const replyTarget = replyingTo;
    let tempId: string | null = null;

    try {
      tempId = onOptimistic?.(text, replyTarget) ?? null;
      const detail = await createComment(postId, text, replyTarget?.id ?? null);
      if (draftKey) {
        window.localStorage.removeItem(draftKey);
      }
      setContent("");
      onCancelReply();
      setStatus(t("已回复。"));
      onCreated(detail);
    } catch (error) {
      onFailed?.(tempId);
      setStatus(error instanceof Error ? error.message : t("回复失败，请重试。"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={submitComment}
      className={surface === "card" ? "rounded-md border border-ink/10 bg-panel/90 p-4 shadow-soft" : "space-y-3"}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="comment-content" className="text-sm font-semibold text-ink">
          {t("写回复")}
        </label>
        {replyingTo ? (
          <button
            type="button"
            onClick={onCancelReply}
            className="inline-flex items-center gap-1 rounded-md bg-mist px-2 py-1 text-xs font-medium text-ink/65 hover:text-ink"
          >
            {t("回复 {author} #{sequence}", { author: t(replyingTo.author_name), sequence: replyingTo.sequence })}
            <X size={13} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <textarea
        id="comment-content"
        value={content}
        onChange={(event) => setContent(event.target.value)}
        rows={4}
        placeholder={replyingTo ? t("回复 {author} #{sequence}", { author: t(replyingTo.author_name), sequence: replyingTo.sequence }) : t("回应这个树洞")}
        className="focus-ring mt-3 w-full rounded-md border border-ink/15 bg-paper px-3 py-3 text-sm leading-6"
      />
      <div className="mt-3 flex flex-wrap items-center justify-end gap-3">
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-md bg-moss px-4 py-2 text-sm font-semibold text-onmoss hover:bg-moss/90 disabled:opacity-50"
        >
          <Send size={16} aria-hidden="true" />
          {t("回复")}
        </button>
      </div>
      {status ? <p className="mt-3 text-sm text-ink/60">{status}</p> : null}
    </form>
  );
}
