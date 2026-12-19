"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { rememberReturnOrigin, saveReturnAnchor } from "@/lib/navigation";
import { getCachedAuthUser } from "@/lib/auth-client";
import type { PostReference } from "@/lib/types";

export function PostReferences({
  references,
  currentPublicNo,
  withOrigin = true,
  sourcePostId
}: {
  references?: PostReference[];
  currentPublicNo: number;
  withOrigin?: boolean;
  sourcePostId?: string;
}) {
  const [open, setOpen] = useState(false);
  const { t } = useLanguage();

  if (!references?.length) {
    return null;
  }

  return (
    <div
      className="mt-3 rounded-r-md border-l-2 border-moss/35 bg-mist/25"
      onClick={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center gap-1 rounded-r-md px-3 py-2 text-left text-xs font-medium text-ink/50 transition-colors hover:text-moss"
      >
        {open ? <ChevronDown size={13} aria-hidden="true" /> : <ChevronRight size={13} aria-hidden="true" />}
        {open ? t("收起引用内容") : t("显示引用内容")}
      </button>
      {open ? (
        <div className="space-y-2 px-3 pb-2">
          {references.map((reference, index) => (
            <Link
              key={reference.public_no}
              href={`/post/${reference.public_no}`}
              onClick={(event) => {
                event.stopPropagation();
                if (sourcePostId) {
                  saveReturnAnchor(getCachedAuthUser()?.id ?? "", sourcePostId);
                }
                if (withOrigin) {
                  const userId = getCachedAuthUser()?.id ?? "";
                  rememberReturnOrigin(userId, `/post/${reference.public_no}`, {
                    href: `/post/${currentPublicNo}`,
                    labelKey: "返回#{number}",
                    labelParams: { number: currentPublicNo }
                  });
                } else if (window.location.pathname === "/" || window.location.pathname === "/favorites") {
                  rememberReturnOrigin(getCachedAuthUser()?.id ?? "", `/post/${reference.public_no}`, {
                    href: window.location.pathname,
                    labelKey: window.location.pathname === "/favorites" ? "返回关注" : "返回广场"
                  });
                }
              }}
              className={`group block rounded-sm ${index > 0 ? "border-t border-ink/10 pt-2" : ""}`}
            >
              <span className="block text-xs font-semibold text-moss">#{reference.public_no}</span>
              <span className="mt-1 block whitespace-pre-wrap break-words text-sm leading-6 text-ink/65 transition-colors group-hover:text-ink">
                {reference.content}
              </span>
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  );
}
