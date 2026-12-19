"use client";

import { useEffect, useState } from "react";
import type { AuthUser } from "@/lib/auth-types";
import { getCachedAuthUser, loadAuthUser, subscribeAuth } from "@/lib/auth-client";

export function useAuthUser() {
  const [state, setState] = useState<AuthUser | null | undefined>(() => getCachedAuthUser());

  useEffect(() => {
    let active = true;
    const sync = () => {
      if (active) {
        setState(getCachedAuthUser());
      }
    };
    const unsubscribe = subscribeAuth(sync);
    sync();
    void loadAuthUser().then(sync);
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return { user: state ?? null, loading: state === undefined };
}
