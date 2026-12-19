"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell, LayoutGrid, Shield, Star } from "lucide-react";
import { HeaderSettings } from "@/components/HeaderSettings";
import { hasUnreadMessages, isCurrentUserAdmin } from "@/lib/data";
import { subscribeAuth } from "@/lib/auth-client";
import { useLanguage } from "@/lib/i18n";

export function HeaderNav() {
  const pathname = usePathname();
  const { t } = useLanguage();
  const [showAdmin, setShowAdmin] = useState(false);
  const [hasUnread, setHasUnread] = useState(false);

  useEffect(() => {
    let active = true;

    async function refresh() {
      const [allowed, unread] = await Promise.all([
        isCurrentUserAdmin().catch(() => false),
        hasUnreadMessages().catch(() => false)
      ]);
      if (active) {
        setShowAdmin(allowed);
        setHasUnread(unread);
      }
    }

    refresh();
    window.addEventListener("treehole:messages-changed", refresh);
    const unsubscribe = subscribeAuth(() => {
      void refresh();
    });

    return () => {
      active = false;
      window.removeEventListener("treehole:messages-changed", refresh);
      unsubscribe();
    };
  }, []);

  const linkClass = (active: boolean) =>
    `relative inline-flex h-9 flex-1 basis-0 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 py-2 text-center sm:px-3 ${
      active
        ? "font-semibold text-moss after:absolute after:bottom-0 after:left-1/2 after:h-0.5 after:w-6 after:-translate-x-1/2 after:rounded-full after:bg-moss after:content-['']"
        : "text-ink/70 hover:bg-mist hover:text-ink dark:text-white/75 dark:hover:bg-white/10 dark:hover:text-white"
    }`;
  const iconLinkClass = (active: boolean) =>
    `relative inline-flex h-9 flex-1 basis-0 items-center justify-center gap-1 whitespace-nowrap rounded-md px-1.5 py-2 text-center sm:px-3 ${
      active
        ? "font-semibold text-moss after:absolute after:bottom-0 after:left-1/2 after:h-0.5 after:w-6 after:-translate-x-1/2 after:rounded-full after:bg-moss after:content-['']"
        : "text-ink/70 hover:bg-mist hover:text-ink dark:text-white/75 dark:hover:bg-white/10 dark:hover:text-white"
    }`;

  return (
    <nav className="flex w-full items-center justify-center gap-1 text-sm font-medium sm:gap-2">
      <Link
        className={linkClass(pathname === "/" || pathname.startsWith("/post/"))}
        href="/"
        scroll={false}
        onClick={(event) => {
          if (pathname !== "/") {
            return;
          }
          event.preventDefault();
          if (window.scrollY > 1) {
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else {
            window.dispatchEvent(new Event("treehole:refresh-board"));
          }
        }}
      >
        <LayoutGrid size={15} aria-hidden="true" />
        {t("广场")}
      </Link>
      <Link className={iconLinkClass(pathname === "/favorites")} href="/favorites">
        <Star size={15} aria-hidden="true" />
        {t("关注")}
      </Link>
      <Link className={iconLinkClass(pathname === "/messages")} href="/messages">
        <Bell size={15} aria-hidden="true" />
        {t("消息")}
        {hasUnread ? (
          <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-moss ring-2 ring-paper" aria-label={t("有新消息")} />
        ) : null}
      </Link>
      {showAdmin ? (
        <Link className={iconLinkClass(pathname === "/admin")} href="/admin">
          <Shield size={15} aria-hidden="true" />
          {t("审核")}
        </Link>
      ) : null}
      <HeaderSettings />
    </nav>
  );
}
