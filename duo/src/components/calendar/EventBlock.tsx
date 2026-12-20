"use client";

import { color } from "@/lib/colors";
import { fmtTime } from "@/lib/dates";
import type { CalEvent } from "@/lib/client/types";
import { useApp } from "../AppProvider";
import { AvatarStack } from "../Members";
import { IRepeat } from "../Icons";

export function EventBlock({ ev, compact, style }: { ev: CalEvent; compact?: boolean; style?: React.CSSProperties }) {
  const { colorFor, openCreate } = useApp();
  const c = color(colorFor(ev.assigneeIds, ev.color));
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        openCreate("event", { event: ev });
      }}
      className="absolute overflow-hidden rounded-xl border px-2 py-1 text-left shadow-[0_1px_2px_rgb(0_0_0/.04)] transition active:scale-[.98]"
      style={{ background: c.bg, borderColor: c.border, color: c.text, ...style }}
    >
      <p className={`font-semibold leading-tight ${compact ? "line-clamp-1 text-[12px]" : "line-clamp-2 text-[13px]"}`}>{ev.title}</p>
      {!compact && (
        <p className="mt-0.5 flex items-center gap-1 text-[11px] opacity-80">
          {fmtTime(ev.start)}
          {ev.rrule && <IRepeat className="h-3 w-3" />}
        </p>
      )}
      {!compact && (
        <span className="absolute bottom-1 right-1">
          <AvatarStack ids={ev.assigneeIds} size={16} />
        </span>
      )}
    </button>
  );
}

export function AllDayBanner({ ev }: { ev: CalEvent }) {
  const { colorFor, openCreate } = useApp();
  const c = color(colorFor(ev.assigneeIds, ev.color));
  return (
    <button
      onClick={() => openCreate("event", { event: ev })}
      className="block w-full truncate rounded-lg border px-2 py-1 text-left text-[12px] font-semibold"
      style={{ background: c.bg, borderColor: c.border, color: c.text }}
    >
      {ev.title}
    </button>
  );
}
