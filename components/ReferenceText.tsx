"use client";

import Link from "next/link";
import { isReferenceNumber } from "@/lib/references";

export function ReferenceText({
  content,
  currentPublicNo,
  className,
  stopPropagation = false,
  withOrigin = true
}: {
  content: string;
  currentPublicNo: number;
  className?: string;
  stopPropagation?: boolean;
  withOrigin?: boolean;
}) {
  const parts = content.split(/(\d+)/g);

  return (
    <p className={className}>
      {parts.map((part, index) => {
        const value = Number(part);
        const isReference = /^\d+$/.test(part) && isReferenceNumber(value, currentPublicNo);

        if (!isReference) {
          return <span key={`${part}-${index}`}>{part}</span>;
        }

        return (
          <Link
            key={`${part}-${index}`}
            href={withOrigin ? `/post/${value}?from=${currentPublicNo}` : `/post/${value}`}
            onClick={(event) => {
              if (stopPropagation) {
                event.stopPropagation();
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
