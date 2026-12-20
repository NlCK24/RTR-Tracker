"use client";

import { useRef, useState } from "react";
import { useSWRConfig } from "swr";

/** Pull down at the top of the page to revalidate all data. */
export function PullToRefresh({ children }: { children: React.ReactNode }) {
  const { mutate } = useSWRConfig();
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const y0 = useRef<number | null>(null);
  const TH = 70;

  return (
    <div
      onTouchStart={(e) => {
        y0.current = window.scrollY <= 0 && !busy ? e.touches[0].clientY : null;
      }}
      onTouchMove={(e) => {
        if (y0.current == null) return;
        const d = e.touches[0].clientY - y0.current;
        if (d > 0 && window.scrollY <= 0) setPull(Math.min(110, d * 0.5));
        else setPull(0);
      }}
      onTouchEnd={async () => {
        if (pull >= TH) {
          setBusy(true);
          setPull(56);
          navigator.vibrate?.(10);
          await mutate(() => true).catch(() => {});
          await new Promise((r) => setTimeout(r, 350));
          setBusy(false);
        }
        setPull(0);
        y0.current = null;
      }}
    >
      <div className="flex items-end justify-center overflow-hidden text-ink-faint" style={{ height: pull, transition: y0.current == null ? "height 200ms ease" : "none" }}>
        <div
          className={`mb-3 h-6 w-6 rounded-full border-2 border-brand/30 border-t-brand ${busy ? "animate-spin" : ""}`}
          style={{ transform: `rotate(${pull * 4}deg)`, opacity: Math.min(1, pull / TH) }}
        />
      </div>
      {children}
    </div>
  );
}
