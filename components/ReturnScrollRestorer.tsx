"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  boardScrollKey,
  readBoardSnapshot,
  readScrollPosition
} from "@/lib/navigation";
import { useAuthUser } from "@/lib/use-auth";

export function ReturnScrollRestorer() {
  const pathname = usePathname();
  const { user } = useAuthUser();

  useEffect(() => {
    if (!user) {
      return;
    }
    const mode = pathname === "/" ? "all" : pathname === "/favorites" ? "favorites" : null;
    if (!mode || !readBoardSnapshot(user.id, mode)) {
      return;
    }
    const scroll = readScrollPosition(user.id, boardScrollKey(mode));
    if (scroll === null) {
      return;
    }
    const frame = requestAnimationFrame(() => {
      window.scrollTo(0, scroll);
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname, user]);

  return null;
}
