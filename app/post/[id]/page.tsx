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
  const from = searchParams.get("from");
  const fromNumber = from && /^\d+$/.test(from) ? Number(from) : null;
  const openReply = searchParams.get("reply") === "1";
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
            className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-ink/70 hover:bg-mist hover:text-ink"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {t(previousTarget.labelKey, previousTarget.labelParams ?? {})}
          </button>
        ) : (
          <Link
            href={origin?.href ?? (fromNumber ? `/post/${fromNumber}` : "/")}
            scroll={false}
            className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-ink/70 hover:bg-mist hover:text-ink"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            {origin ? t(origin.labelKey, origin.labelParams ?? {}) : fromNumber ? t("返回#{number}", { number: fromNumber }) : t("返回广场")}
          </Link>
        )}
        <PostDetailPanel
          postId={params.id}
          initialReplyOpen={openReply}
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
