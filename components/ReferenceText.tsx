"use client";

import Link from "next/link";
import { isReferenceNumber } from "@/lib/references";
import { rememberReturnOrigin, saveReturnAnchor } from "@/lib/navigation";
import { getCachedAuthUser } from "@/lib/auth-client";

export function ReferenceText({
  content,
  currentPublicNo,
  className,
  stopPropagation = false,
  withOrigin = true,
  allowedReferenceNos,
  sourcePostId
}: {
  content: string;
  currentPublicNo: number;
  className?: string;
  stopPropagation?: boolean;
  withOrigin?: boolean;
  allowedReferenceNos?: number[];
  sourcePostId?: string;
}) {
  const parts = content.split(/(\d+)/g);

  return (
    <p className={className}>
      {parts.map((part, index) => {
        const value = Number(part);
        const isReference =
          /^\d+$/.test(part) &&
          value !== currentPublicNo &&
          (allowedReferenceNos ? allowedReferenceNos.includes(value) : isReferenceNumber(value, currentPublicNo));

        if (!isReference) {
          return <span key={`${part}-${index}`}>{part}</span>;
        }

        return (
          <Link
            key={`${part}-${index}`}
            href={`/post/${value}`}
            onClick={(event) => {
              if (stopPropagation) {
                event.stopPropagation();
              }
              if (sourcePostId) {
                saveReturnAnchor(getCachedAuthUser()?.id ?? "", sourcePostId);
              }
              if (withOrigin) {
                const userId = getCachedAuthUser()?.id ?? "";
                rememberReturnOrigin(userId, `/post/${value}`, {
                  href: `/post/${currentPublicNo}`,
                  labelKey: "返回#{number}",
                  labelParams: { number: currentPublicNo }
                });
              } else if (window.location.pathname === "/" || window.location.pathname === "/favorites") {
                rememberReturnOrigin(getCachedAuthUser()?.id ?? "", `/post/${value}`, {
                  href: window.location.pathname,
                  labelKey: window.location.pathname === "/favorites" ? "返回关注" : "返回广场"
                });
              }
            }}
            className="font-semibold text-moss underline decoration-moss/40 underline-offset-4 hover:text-ink hover:decoration-ink/50"
          >
            {part}
          </Link>
        );
      })}
    </p>
  );
}
