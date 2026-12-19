"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { PostDetailPanel } from "@/components/PostDetailPanel";
import { useLanguage } from "@/lib/i18n";

export default function PostDetailPage() {
  const { t } = useLanguage();
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const from = searchParams.get("from");
  const fromNumber = from && /^\d+$/.test(from) ? Number(from) : null;
  const openReply = searchParams.get("reply") === "1";

  return (
    <AuthGate>
      <main className="mx-auto max-w-3xl px-4 py-4 sm:px-6">
        <Link
          href={fromNumber ? `/post/${fromNumber}` : "/"}
          className="mb-4 inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-ink/70 hover:bg-mist hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          {fromNumber ? t("返回#{number}", { number: fromNumber }) : t("返回广场")}
        </Link>
        <PostDetailPanel postId={params.id} initialReplyOpen={openReply} />
      </main>
    </AuthGate>
  );
}
