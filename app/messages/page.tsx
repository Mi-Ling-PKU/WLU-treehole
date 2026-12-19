"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Check, Mail, MailOpen, RotateCcw } from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { EmptyState } from "@/components/EmptyState";
import { listMessages, markAllMessagesRead, markMessageRead, markMessageUnread } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";
import { localizeServerMessage } from "@/lib/i18n-core";
import { readMessagesSnapshot, rememberReturnOrigin, saveMessagesSnapshot } from "@/lib/navigation";
import type { Message } from "@/lib/types";

export default function MessagesPage() {
  const router = useRouter();
  const { lang, t, locale } = useLanguage();
  const formatter = new Intl.DateTimeFormat(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const skipNextLoadRef = useRef(false);
  const scrollYRef = useRef(0);

  const loadMessages = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      setMessages(await listMessages());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : t("加载失败，请重试。"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    const snapshot = readMessagesSnapshot();
    if (snapshot) {
      setMessages(snapshot.messages);
      setLoading(false);
      scrollYRef.current = snapshot.scrollY;
      skipNextLoadRef.current = true;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => window.scrollTo(0, snapshot.scrollY));
      });
      void listMessages().then(setMessages).catch(() => {
        // Keep the restored messages visible; explicit reload will surface errors.
      });
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || skipNextLoadRef.current) {
      skipNextLoadRef.current = false;
      return;
    }
    void loadMessages();
  }, [hydrated, loadMessages]);

  useEffect(() => {
    if (!hydrated) {
      return;
    }
    saveMessagesSnapshot(messages, scrollYRef.current || window.scrollY);
    let frame = 0;
    const onScroll = () => {
      scrollYRef.current = window.scrollY;
      if (frame) {
        return;
      }
      frame = requestAnimationFrame(() => {
        frame = 0;
        saveMessagesSnapshot(messages, window.scrollY);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) {
        cancelAnimationFrame(frame);
      }
    };
  }, [hydrated, messages]);

  function notifyMessagesChanged() {
    window.dispatchEvent(new Event("treehole:messages-changed"));
  }

  async function markRead(messageId: string) {
    try {
      await markMessageRead(messageId);
      await loadMessages();
      notifyMessagesChanged();
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : t("操作失败，请重试。"));
    }
  }

  async function markUnread(messageId: string) {
    try {
      await markMessageUnread(messageId);
      await loadMessages();
      notifyMessagesChanged();
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : t("操作失败，请重试。"));
    }
  }

  async function markAllRead() {
    try {
      await markAllMessagesRead();
      await loadMessages();
      notifyMessagesChanged();
    } catch (markError) {
      setError(markError instanceof Error ? markError.message : t("操作失败，请重试。"));
    }
  }

  async function openMessage(message: Message) {
    if (!message.post_id) {
      return;
    }

    try {
      let nextMessages = messages;
      if (!message.read_at) {
        await markMessageRead(message.id);
        nextMessages = messages.map((item) =>
          item.id === message.id ? { ...item, read_at: new Date().toISOString() } : item
        );
        setMessages(nextMessages);
        notifyMessagesChanged();
      }
      saveMessagesSnapshot(nextMessages, window.scrollY);
      rememberReturnOrigin(`/post/${message.post_id}`, { href: "/messages", labelKey: "返回消息" });
      router.push(`/post/${message.post_id}`);
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : t("打开失败，请重试。"));
    }
  }

  return (
    <AuthGate>
      <main className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
        <Link href="/" className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-ink/70 hover:bg-mist hover:text-ink">
          <ArrowLeft size={16} aria-hidden="true" />
          {t("返回广场")}
        </Link>

        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-ink">{t("消息")}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={markAllRead}
              className="rounded-md border border-ink/10 bg-panel px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-mist hover:text-ink"
            >
              {t("全部已读")}
            </button>
            <button
              type="button"
              onClick={loadMessages}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-md border border-ink/10 bg-panel px-3 py-2 text-sm font-semibold text-ink/70 hover:bg-mist hover:text-ink disabled:opacity-50"
            >
              <RotateCcw size={16} aria-hidden="true" />
              {t("刷新")}
            </button>
          </div>
        </div>

        {error ? <p className="mb-4 rounded-md bg-clay/10 p-3 text-sm text-clay">{error}</p> : null}
        {!loading && !error && messages.length === 0 ? <EmptyState title={t("还没有消息")} /> : null}

        <div className="space-y-3">
          {messages.map((message) => {
            const localized = localizeServerMessage(message, lang);
            return (
            <article key={message.id} className="rounded-md border border-ink/10 bg-panel/90 p-4 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <MailOpen size={16} className={message.read_at ? "text-ink/35" : "text-moss"} aria-hidden="true" />
                  <h2 className="text-sm font-semibold text-ink">{localized.title}</h2>
                  {!message.read_at ? <span className="rounded-md bg-moss/10 px-2 py-1 text-xs font-medium text-moss">{t("未读")}</span> : null}
                </div>
                <span className="text-xs text-ink/55">{formatter.format(new Date(message.created_at))}</span>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-ink/70">{localized.content}</p>
              <div className="mt-3 flex flex-wrap gap-2 border-t border-ink/10 pt-3">
                {message.post_id ? (
                  <button
                    type="button"
                    onClick={() => openMessage(message)}
                    className="rounded-md bg-moss px-3 py-2 text-xs font-semibold text-onmoss hover:bg-moss/90"
                  >
                    {t("查看树洞")}
                  </button>
                ) : null}
                {!message.read_at ? (
                  <button
                    type="button"
                    onClick={() => markRead(message.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-ink/10 px-3 py-2 text-xs font-semibold text-ink/70 hover:bg-mist"
                  >
                    <Check size={14} aria-hidden="true" />
                    {t("标记已读")}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => markUnread(message.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-ink/10 px-3 py-2 text-xs font-semibold text-ink/70 hover:bg-mist"
                  >
                    <Mail size={14} aria-hidden="true" />
                    {t("设为未读")}
                  </button>
                )}
              </div>
            </article>
            );
          })}
        </div>
      </main>
    </AuthGate>
  );
}
