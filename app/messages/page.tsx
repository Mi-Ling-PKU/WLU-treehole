"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Mail, MailOpen, RotateCcw } from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { EmptyState } from "@/components/EmptyState";
import { MessageDeleteButton } from "@/components/MessageDeleteButton";
import { listMessages, markAllMessagesRead, markMessageRead, markMessageUnread } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";
import { localizeServerMessage } from "@/lib/i18n-core";
import {
  messagesScrollKey,
  readMessagesSnapshot,
  readScrollPosition,
  rememberReturnOrigin,
  saveMessagesSnapshot,
  saveScrollPosition
} from "@/lib/navigation";
import type { Message } from "@/lib/types";
import { useAuthUser } from "@/lib/use-auth";
import { getCachedAuthUser } from "@/lib/auth-client";

export default function MessagesPage() {
  const router = useRouter();
  const { lang, t, locale } = useLanguage();
  const { user } = useAuthUser();
  const formatter = new Intl.DateTimeFormat(locale, { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const initializedUserIdRef = useRef<string | null>(null);
  const latestMessagesRef = useRef<Message[]>([]);
  const userId = user?.id ?? "";

  useEffect(() => {
    latestMessagesRef.current = messages;
  }, [messages]);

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
    if (!userId || initializedUserIdRef.current === userId) {
      return;
    }
    initializedUserIdRef.current = userId;
    const snapshot = readMessagesSnapshot(userId);
    if (snapshot) {
      setMessages(snapshot.messages);
      setLoading(false);
      const scroll = readScrollPosition(userId, messagesScrollKey()) ?? snapshot.scrollY;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => window.scrollTo(0, scroll));
      });
      void listMessages().then(setMessages).catch(() => {
        // Keep the restored messages visible; explicit reload will surface errors.
      });
      return;
    }
    void listMessages()
      .then(setMessages)
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : t("加载失败，请重试。")))
      .finally(() => setLoading(false));
  }, [t, userId]);

  useEffect(() => {
    if (!userId) {
      return;
    }
    const persistSnapshot = () => {
      saveMessagesSnapshot(userId, latestMessagesRef.current, window.scrollY);
    };
    const onScroll = () => {
      saveScrollPosition(userId, messagesScrollKey(), window.scrollY);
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
  }, [userId]);

  function notifyMessagesChanged() {
    window.dispatchEvent(new Event("treehole:messages-changed"));
  }

  function handleMessageDeleted(messageId: string) {
    const nextMessages = messages.filter((message) => message.id !== messageId);
    latestMessagesRef.current = nextMessages;
    setMessages(nextMessages);
    if (userId) {
      saveMessagesSnapshot(userId, nextMessages, window.scrollY);
    }
    notifyMessagesChanged();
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
      saveMessagesSnapshot(userId, nextMessages, window.scrollY);
      rememberReturnOrigin(userId, `/post/${message.post_id}`, { href: "/messages", labelKey: "返回消息" });
      router.push(`/post/${message.post_id}`);
    } catch (openError) {
      setError(openError instanceof Error ? openError.message : t("打开失败，请重试。"));
    }
  }

  return (
    <AuthGate>
      <main className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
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
                    className="rounded-md bg-moss/[0.12] px-3 py-2 text-xs font-semibold text-moss transition-colors duration-150 hover:bg-moss/[0.18] active:bg-moss/[0.24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-moss/50 focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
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
                <div className="ml-auto">
                  <MessageDeleteButton messageId={message.id} onDeleted={() => handleMessageDeleted(message.id)} />
                </div>
              </div>
            </article>
            );
          })}
        </div>
      </main>
    </AuthGate>
  );
}
