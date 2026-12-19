"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { deleteMessage } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";

export function MessageDeleteButton({ messageId, onDeleted }: { messageId: string; onDeleted: () => void }) {
  const { t } = useLanguage();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function remove() {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await deleteMessage(messageId);
      setConfirming(false);
      onDeleted();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t("删除失败，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-start gap-2" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        disabled={busy}
        onClick={remove}
        onBlur={() => setConfirming(false)}
        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium ${
          confirming ? "bg-clay/10 text-clay" : "text-ink/55 hover:bg-mist hover:text-ink"
        } disabled:opacity-50`}
        title={confirming ? t("再次点击确认删除") : t("删除")}
      >
        <Trash2 size={14} aria-hidden="true" />
        {confirming ? t("确认删除") : t("删除")}
      </button>
      {error ? <span className="text-xs text-clay">{error}</span> : null}
    </div>
  );
}
