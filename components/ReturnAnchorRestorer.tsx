"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { readReturnAnchor, scrollToAnchor } from "@/lib/navigation";
import { useAuthUser } from "@/lib/use-auth";

export function ReturnAnchorRestorer() {
  const pathname = usePathname();
  const { user } = useAuthUser();

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useEffect(() => {
    if (!user || (pathname !== "/" && pathname !== "/favorites" && pathname !== "/messages")) {
      return;
    }
    let settled = false;
    let observer: MutationObserver | null = null;
    const attempt = () => {
      if (settled) {
        return;
      }
      const anchor = readReturnAnchor(user.id);
      if (!anchor) {
        window.scrollTo(0, 0);
        settled = true;
        observer?.disconnect();
        return;
      }
      if (scrollToAnchor(anchor)) {
        settled = true;
        observer?.disconnect();
      }
    };
    const frame = requestAnimationFrame(attempt);
    observer = new MutationObserver(attempt);
    observer.observe(document.body, { childList: true, subtree: true });
    const timeout = window.setTimeout(() => observer?.disconnect(), 5000);
    return () => {
      settled = true;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      window.clearTimeout(timeout);
    };
  }, [pathname, user]);

  return null;
}
