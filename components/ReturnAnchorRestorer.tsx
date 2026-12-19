"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { readReturnAnchor, scrollToPostAnchor } from "@/lib/navigation";
import { useAuthUser } from "@/lib/use-auth";

export function ReturnAnchorRestorer() {
  const pathname = usePathname();
  const { user } = useAuthUser();

  useEffect(() => {
    if (!user || (pathname !== "/" && pathname !== "/favorites")) {
      return;
    }
    let settled = false;
    let observer: MutationObserver | null = null;
    const debug = (event: string) => {
      try {
        const previous = JSON.parse(sessionStorage.getItem("treehole:anchor-debug") || "[]");
        previous.push({
          event,
          at: Date.now(),
          pathname: window.location.pathname,
          key: (window as unknown as { navigation?: { currentEntry?: { key?: string } } }).navigation?.currentEntry?.key,
          anchor: readReturnAnchor(user.id)
        });
        sessionStorage.setItem("treehole:anchor-debug", JSON.stringify(previous.slice(-30)));
      } catch {
        // ignore
      }
    };
    debug("effect");
    const attempt = () => {
      if (settled) {
        return;
      }
      const anchor = readReturnAnchor(user.id);
      debug("attempt");
      if (!anchor) {
        window.scrollTo(0, 0);
        settled = true;
        observer?.disconnect();
        return;
      }
      if (scrollToPostAnchor(anchor)) {
        debug("scrolled");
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

  return <span hidden data-anchor-restorer={pathname} data-anchor-user={user?.id ?? ""} />;
}
