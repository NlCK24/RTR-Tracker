"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { IChevL } from "@/components/Icons";

const TITLES: Record<string, string> = { "/more/photos": "Memories", "/more/rewards": "Rewards", "/more/sync": "Calendar sync" };

export default function MoreLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const title = TITLES[path];
  return (
    <>
      {title && (
        <div className="flex items-center gap-1 px-2 pt-2">
          <Link href="/more" className="grid h-11 w-11 place-items-center rounded-full text-ink-soft" aria-label="Back">
            <IChevL className="h-5 w-5" />
          </Link>
          <h2 className="font-display text-xl font-semibold">{title}</h2>
        </div>
      )}
      {children}
    </>
  );
}
