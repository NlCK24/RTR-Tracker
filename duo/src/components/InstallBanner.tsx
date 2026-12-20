"use client";

import { useEffect, useState } from "react";
import { isIOS, isStandalone } from "@/lib/client/pwa";
import { IX } from "./Icons";

/** iPhone Safari only: nudge to Add to Home Screen (needed for notifications). */
export function InstallBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const snoozed = Number(localStorage.getItem("duo:installSnooze") || 0);
    setShow(isIOS() && !isStandalone() && Date.now() > snoozed);
  }, []);
  if (!show) return null;
  return (
    <div className="mx-3 mt-3 flex items-center gap-3 rounded-2xl bg-brand-soft p-3 text-sm animate-rise">
      <img src="/icons/icon-192.png" alt="" className="h-10 w-10 rounded-xl" />
      <p className="flex-1 leading-snug">
        <strong>Install Duo:</strong> tap{" "}
        <svg viewBox="0 0 24 24" className="inline h-4 w-4 -translate-y-0.5 text-brand-deep" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-label="Share">
          <path d="M12 3v12M8 7l4-4 4 4" />
          <path d="M6 11H5a1 1 0 00-1 1v8a1 1 0 001 1h14a1 1 0 001-1v-8a1 1 0 00-1-1h-1" />
        </svg>{" "}
        then <strong>Add to Home Screen</strong> for full-screen and notifications.
      </p>
      <button
        onClick={() => {
          localStorage.setItem("duo:installSnooze", String(Date.now() + 7 * 864e5));
          setShow(false);
        }}
        className="grid h-9 w-9 place-items-center rounded-full text-ink-soft"
        aria-label="Dismiss"
      >
        <IX className="h-4 w-4" />
      </button>
    </div>
  );
}
