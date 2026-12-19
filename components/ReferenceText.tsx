"use client";

import Link from "next/link";
import { isReferenceNumber } from "@/lib/references";
import { rememberReferenceReturn } from "@/lib/navigation";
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
              rememberReferenceReturn(
                getCachedAuthUser()?.id ?? "",
                sourcePostId,
                currentPublicNo,
                value,
                withOrigin
              );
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
