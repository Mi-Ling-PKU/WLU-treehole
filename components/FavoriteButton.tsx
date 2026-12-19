"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { setFavorite } from "@/lib/data";
import { useLanguage } from "@/lib/i18n";

export function FavoriteButton({
  postId,
  count,
  initialFavorited,
  onChange,
  onSuccess
}: {
  postId: string;
  count: number;
  initialFavorited: boolean;
  onChange?: (favorited: boolean, count: number) => void;
  onSuccess?: (favorited: boolean, count: number) => void;
}) {
  const { t } = useLanguage();
  const [favorited, setFavorited] = useState(initialFavorited);
  const [displayCount, setDisplayCount] = useState(count);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFavorited(initialFavorited);
    setDisplayCount(count);
  }, [initialFavorited, count]);

  async function toggle() {
    if (busy) {
      return;
    }
    const previousFavorited = favorited;
    const previousCount = displayCount;
    const nextFavorited = !previousFavorited;
    const nextCount = Math.max(0, previousCount + (nextFavorited ? 1 : -1));
    setBusy(true);
    setError(null);
    setFavorited(nextFavorited);
    setDisplayCount(nextCount);
    onChange?.(nextFavorited, nextCount);
    try {
      await setFavorite(postId, nextFavorited);
      onSuccess?.(nextFavorited, nextCount);
    } catch (failure) {
      setFavorited(previousFavorited);
      setDisplayCount(previousCount);
      onChange?.(previousFavorited, previousCount);
      setError(failure instanceof Error ? failure.message : t("操作失败，请重试。"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex items-center gap-1" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        disabled={busy}
        onClick={toggle}
        aria-pressed={favorited}
        className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold ${
          favorited
            ? "bg-black/5 text-black hover:bg-black/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/15"
            : "text-ink/55 hover:bg-mist hover:text-ink"
        } disabled:opacity-60`}
      >
        <Star size={14} fill={favorited ? "currentColor" : "none"} aria-hidden="true" />
        <span>{displayCount}</span>
      </button>
      {error ? <span role="status" className="text-[11px] text-clay">{error}</span> : null}
    </span>
  );
}
