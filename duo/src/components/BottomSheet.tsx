"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { IX } from "./Icons";

/**
 * Slide-up sheet with drag-to-dismiss on the grab handle/header.
 * Content scrolls inside; the sheet respects the bottom safe area.
 */
export function BottomSheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  const [dy, setDy] = useState(0);
  const start = useRef<number | null>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (open) {
      const r = requestAnimationFrame(() => setShown(true));
      document.body.style.overflow = "hidden";
      return () => cancelAnimationFrame(r);
    }
    setShown(false);
    document.body.style.overflow = "";
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);

  if (!mounted || (!open && !shown)) return null;

  const onStart = (e: React.TouchEvent) => (start.current = e.touches[0].clientY);
  const onMove = (e: React.TouchEvent) => {
    if (start.current == null) return;
    setDy(Math.max(0, e.touches[0].clientY - start.current));
  };
  const onEnd = () => {
    if (dy > 110) onClose();
    setDy(0);
    start.current = null;
  };

  return createPortal(
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true">
      <div className={`absolute inset-0 bg-black/40 transition-opacity duration-300 ${shown && open ? "opacity-100" : "opacity-0"}`} onClick={onClose} />
      <div
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-xl flex-col rounded-t-[28px] bg-paper shadow-[var(--shadow-float)]"
        style={{
          transform: shown && open ? `translateY(${dy}px)` : "translateY(100%)",
          transition: start.current != null ? "none" : "transform 320ms cubic-bezier(.2,.8,.2,1)",
        }}
        onTransitionEnd={() => !open && setShown(false)}
      >
        <div className="shrink-0 touch-none px-5 pt-2.5" onTouchStart={onStart} onTouchMove={onMove} onTouchEnd={onEnd}>
          <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-line" />
          <div className="flex min-h-10 items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold">{title}</h2>
            <button onClick={onClose} aria-label="Close" className="-mr-2 grid h-10 w-10 place-items-center rounded-full text-ink-soft hover:bg-canvas">
              <IX className="h-5 w-5" />
            </button>
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 pt-2">{children}</div>
        {footer && <div className="shrink-0 border-t border-line px-5 pt-3" style={{ paddingBottom: "calc(var(--safe-bottom) + 12px)" }}>{footer}</div>}
        {!footer && <div style={{ height: "var(--safe-bottom)" }} />}
      </div>
    </div>,
    document.body,
  );
}
