"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { PostDetailPanel } from "@/components/PostDetailPanel";
import { useLanguage } from "@/lib/i18n";
import { previousHistoryTarget, readReturnOrigin } from "@/lib/navigation";
import type { ReturnOrigin } from "@/lib/navigation";
import { useAuthUser } from "@/lib/use-auth";

export default function PostDetailPage() {
  const { t } = useLanguage();
  const { user } = useAuthUser();
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const openReply = searchParams.get("reply") === "1";
  const commentId = searchParams.get("comment");
  const [origin, setOrigin] = useState<ReturnOrigin | null>(null);
  const [previousTarget, setPreviousTarget] = useState<ReturnType<typeof previousHistoryTarget>>(null);

  useEffect(() => {
    setOrigin(user ? readReturnOrigin(user.id, window.location.pathname) : null);
    setPreviousTarget(previousHistoryTarget());
  }, [params.id, user]);

  return (
    <AuthGate>
      <main className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
        {previousTarget ? (
          <button
            type="button"
            onClick={() => router.back()}
            className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-overlay/75 hover:bg-overlay/10 hover:text-overlay"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {t(previousTarget.labelKey, previousTarget.labelParams ?? {})}
          </button>
        ) : (
          <Link
            href={origin?.href ?? "/"}
            scroll={false}
            className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-overlay/75 hover:bg-overlay/10 hover:text-overlay"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {origin ? t(origin.labelKey, origin.labelParams ?? {}) : t("返回广场")}
          </Link>
        )}
        <PostDetailPanel
          postId={params.id}
          initialReplyOpen={openReply}
          initialCommentId={commentId}
          onPostDeleted={() => {
            if (previousTarget) {
              router.back();
            } else {
              router.replace(origin?.href ?? "/");
            }
          }}
        />
      </main>
    </AuthGate>
  );
}
