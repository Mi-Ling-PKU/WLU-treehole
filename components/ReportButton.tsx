"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
import { createReport } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";
import { useAuthUser } from "@/lib/use-auth";
import type { ReportTargetType } from "@/lib/types";

export function ReportButton({
  targetType,
  targetId,
  authorId
}: {
  targetType: ReportTargetType;
  targetId: string;
  authorId?: string;
}) {
  const { t } = useLanguage();
  const { user } = useAuthUser();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (authorId && user?.id === authorId) {
    return null;
  }

  async function submit() {
    if (!reason.trim()) {
      setMessage(t("请填写原因。"));
      return;
    }

    setBusy(true);
    setMessage(null);
    try {
      await createReport(targetType, targetId, reason.trim());
      setReason("");
      setOpen(false);
      setMessage(t("已收到举报。"));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : t("提交失败，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-ink/55 hover:bg-mist hover:text-ink"
      >
        <Flag size={14} aria-hidden="true" />
        {t("举报")}
      </button>
      {open ? (
        <div className="rounded-md border border-ink/10 bg-panel p-3">
          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            rows={3}
            placeholder={t("举报原因")}
            className="focus-ring w-full rounded-md border border-ink/15 bg-paper px-3 py-2 text-sm"
          />
          <div className="mt-2 flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className="rounded-md px-3 py-2 text-sm text-ink/60 hover:bg-mist">
              {t("取消")}
            </button>
            <button type="button" disabled={busy} onClick={submit} className="rounded-md bg-clay px-3 py-2 text-sm font-semibold text-onclay disabled:opacity-50">
              {t("提交")}
            </button>
          </div>
        </div>
      ) : null}
      {message ? <p className="text-xs text-ink/55">{message}</p> : null}
    </div>
  );
}
