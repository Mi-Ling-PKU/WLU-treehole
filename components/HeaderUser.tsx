"use client";

import { LogOut, UserRound } from "lucide-react";
import { signOut } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";
import { useAuthUser } from "@/lib/use-auth";

export function HeaderUser() {
  const { user } = useAuthUser();
  const { t } = useLanguage();

  if (!user) {
    return null;
  }

  return (
    <div className="flex min-w-0 items-center gap-2 text-sm text-ink/70 dark:text-white/80">
      <UserRound className="hidden shrink-0 sm:block" size={16} aria-hidden="true" />
      <span className="max-w-[6.5rem] truncate sm:max-w-40">{user.email}</span>
      <button
        type="button"
        onClick={() => void signOut()}
        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-ink/10 px-2 py-1.5 font-medium hover:bg-mist hover:text-ink dark:border-white/15 dark:hover:bg-white/10 dark:hover:text-white"
      >
        <LogOut size={15} aria-hidden="true" />
        {t("退出")}
      </button>
    </div>
  );
}
