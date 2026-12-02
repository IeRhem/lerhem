"use client";

import Image from "next/image";
import Link from "next/link";
import { IconChevronRight, IconClick } from "@tabler/icons-react";
import { useState } from "react";

export interface JournalEntryData {
  id: string;
  title: string;
  date: string;
  image?: string;
  imageAlt: string;
  href: string;
}

export default function JournalCard({
  title,
  date,
  image,
  imageAlt,
  href,
}: JournalEntryData) {
  const [cursorPosition, setCursorPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);

  return (
    <Link
      href={href}
      aria-label={`Read ${title}`}
      className="flex cursor-none items-center gap-3 rounded-xl bg-background p-2 pr-2 text-foreground transition-colors hover:bg-secondary/10 md:pr-6 lg:gap-4 lg:pr-6"
      onPointerMove={(event) => {
        if (event.pointerType === "mouse") {
          setCursorPosition({ x: event.clientX, y: event.clientY });
        }
      }}
      onPointerLeave={() => setCursorPosition(null)}
    >
      <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary/20 font-heading text-xl font-bold text-secondary sm:size-20">
        {image ? (
          <Image
            src={image}
            alt={imageAlt || title}
            fill
            sizes="80px"
            className="object-cover"
          />
        ) : (
          <span aria-hidden="true">{title.slice(0, 2).toUpperCase()}</span>
        )}
      </div>

      <div className="flex w-full items-center justify-between gap-2 lg:gap-4">
        <h3 className="w-full max-w-50 min-w-0 truncate text-lg font-medium md:max-w-md lg:max-w-lg">
          {title}
        </h3>

        <div>
          <time
            dateTime={date}
            className="hidden shrink-0 text-sm text-muted-foreground lg:block lg:text-base"
          >
            {new Date(date).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            })}
          </time>
        </div>

        <span className="icon shrink-0" aria-hidden="true">
          <IconChevronRight size={30} stroke={2.5} />
        </span>
      </div>
      {cursorPosition && (
        <span
          aria-hidden="true"
          className="pointer-events-none fixed z-50 flex -translate-x-1/2 -translate-y-1/2 rotate-[-8deg] items-center gap-1 rounded-full bg-foreground px-3 py-2 text-xl text-background"
          style={{ left: cursorPosition.x, top: cursorPosition.y }}
        >
          <IconClick size={30} stroke={2} />
          Click me
        </span>
      )}
    </Link>
  );
}
