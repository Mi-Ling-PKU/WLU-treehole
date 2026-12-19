"use client";

import Link from "next/link";
import { HeaderNav } from "@/components/HeaderNav";

export function SiteHeader() {
  return (
    <>
      <header className="border-b border-ink/10 bg-paper/90 text-ink backdrop-blur-md dark:border-white/10 dark:text-white">
        <div className="mx-auto flex h-12 max-w-3xl items-center justify-center px-4 sm:px-6">
          <Link href="/" className="shrink-0 rounded-md px-2 py-1 text-base font-semibold tracking-tight text-ink hover:bg-mist dark:text-white dark:hover:bg-white/10">
            W大树洞
          </Link>
        </div>
      </header>
      <div className="sticky top-0 z-40 border-b border-ink/10 bg-paper/85 text-ink backdrop-blur-md dark:border-white/10 dark:text-white">
        <div className="mx-auto flex h-12 max-w-3xl items-center px-4 sm:px-6">
          <HeaderNav />
        </div>
      </div>
    </>
  );
}
