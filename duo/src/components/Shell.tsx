"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "./AppProvider";
import { Dot } from "./Members";
import { WeatherChip } from "./Weather";
import { ICalendar, ILists, IMeals, IMore, IPlus, ISparkle, ITasks } from "./Icons";
import { BottomSheet } from "./BottomSheet";
import { CreateSheets } from "./CreateSheets";
import { Sidekick } from "./Sidekick";
import { PullToRefresh } from "./PullToRefresh";
import { registerServiceWorker } from "@/lib/client/pwa";
import { api } from "@/lib/client/api";
import { applyTheme, watchSystemTheme } from "@/lib/client/theme";
import { InstallBanner } from "./InstallBanner";

const NAV = [
  { href: "/calendar", label: "Calendar", Icon: ICalendar },
  { href: "/tasks", label: "Tasks", Icon: ITasks },
  { href: "/meals", label: "Meals", Icon: IMeals },
  { href: "/lists", label: "Lists", Icon: ILists },
  { href: "/more", label: "More", Icon: IMore },
];

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return <span className="text-xs font-medium text-ink-soft tabular-nums">{now?.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>;
}

function Header() {
  const { me, members, filter, setFilter, connected } = useApp();
  const [sidekick, setSidekick] = useState(false);
  const pills = [{ id: "all", label: "Both", c: "mint" }, ...members.map((m) => ({ id: m.id, label: m.id === me.user.id ? "Me" : m.name, c: m.color }))];
  return (
    <header className="sticky top-0 z-40 border-b border-line/70 bg-paper/85 backdrop-blur-xl pt-safe px-safe">
      <div className="flex items-center gap-2 px-4 pt-2">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h1 className="truncate font-display text-[22px] font-semibold leading-tight">{me.household?.name}</h1>
            <span title={connected ? "Live" : "Reconnecting…"} className={`h-1.5 w-1.5 shrink-0 rounded-full ${connected ? "bg-brand" : "bg-ink-faint"}`} />
          </div>
          <div className="flex items-center gap-2">
            <Clock />
            <WeatherChip />
          </div>
        </div>
        <button
          onClick={() => setSidekick(true)}
          aria-label="Open Sidekick assistant"
          className="flex h-11 items-center gap-1.5 rounded-full bg-gradient-to-br from-brand-soft to-lilac-soft px-3.5 text-sm font-semibold text-ink"
        >
          <ISparkle className="h-5 w-5 text-brand-deep" />
          Sidekick
        </button>
      </div>
      <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 py-2.5">
        {pills.map((p) => (
          <button
            key={p.id}
            onClick={() => setFilter(p.id)}
            aria-pressed={filter === p.id}
            className={`flex h-9 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition ${filter === p.id ? "bg-sel text-on-sel" : "bg-canvas text-ink-soft"}`}
          >
            <Dot c={p.c} />
            {p.label}
          </button>
        ))}
      </div>
      <Sidekick open={sidekick} onClose={() => setSidekick(false)} />
    </header>
  );
}

function BottomNav() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-paper/90 backdrop-blur-xl pb-safe px-safe" aria-label="Main">
      <ul className="mx-auto flex h-[var(--nav-h)] max-w-xl items-stretch">
        {NAV.map(({ href, label, Icon }) => {
          const active = path === href || path.startsWith(href + "/");
          return (
            <li key={href} className="flex-1">
              <Link href={href} className={`flex h-full flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition ${active ? "text-brand-deep" : "text-ink-faint"}`} aria-current={active ? "page" : undefined}>
                <span className={`grid h-8 w-14 place-items-center rounded-full transition ${active ? "bg-brand-soft" : ""}`}>
                  <Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.1 : 1.8} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Fab() {
  const { openCreate, menuOpen, setMenuOpen } = useApp();
  const path = usePathname();
  // Context-aware default: the FAB opens the most likely thing for this tab.
  const primary = path.startsWith("/tasks") ? "task" : path.startsWith("/meals") ? "meal" : path.startsWith("/lists") ? "item" : null;
  const items = [
    { kind: "event" as const, label: "Event", emoji: "📅", hint: "Something on the calendar" },
    { kind: "task" as const, label: "Task or chore", emoji: "✅", hint: "Assign it, earn stars" },
    { kind: "meal" as const, label: "Meal", emoji: "🍽️", hint: "Plan a dinner" },
    { kind: "item" as const, label: "List item", emoji: "🛒", hint: "Groceries, errands…" },
  ];
  return (
    <>
      <button
        onClick={() => (primary ? openCreate(primary) : setMenuOpen(true))}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenuOpen(true);
        }}
        aria-label="Create"
        className="fixed z-50 grid h-14 w-14 place-items-center rounded-full bg-brand text-white shadow-[var(--shadow-float)] transition active:scale-95"
        style={{ right: "calc(var(--safe-right) + 18px)", bottom: "calc(var(--nav-h) + var(--safe-bottom) + 16px)" }}
      >
        <IPlus className="h-7 w-7" strokeWidth={2.4} />
      </button>
      <BottomSheet open={menuOpen} onClose={() => setMenuOpen(false)} title="Add something">
        <div className="grid grid-cols-2 gap-3 pb-2">
          {items.map((i) => (
            <button key={i.kind} onClick={() => openCreate(i.kind)} className="card flex flex-col items-start gap-1 p-4 text-left ring-1 ring-line active:scale-[.98]">
              <span className="text-2xl">{i.emoji}</span>
              <span className="font-semibold">{i.label}</span>
              <span className="text-xs text-ink-soft">{i.hint}</span>
            </button>
          ))}
        </div>
      </BottomSheet>
    </>
  );
}

/** Record the phone's time zone on the household (reminders + 8am digest use it). */
function useHouseholdTimezone() {
  const { me } = useApp();
  useEffect(() => {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (me.household && !me.household.timezone && tz) api("/api/household", { method: "PATCH", json: { timezone: tz } }).catch(() => {});
  }, [me.household]);
}

export function Shell({ children }: { children: React.ReactNode }) {
  useHouseholdTimezone();
  useEffect(() => {
    registerServiceWorker();
    applyTheme();
    return watchSystemTheme();
  }, []);
  return (
    <div className="mx-auto min-h-dvh max-w-xl bg-canvas">
      <Header />
      <InstallBanner />
      <PullToRefresh>
        <main className="pb-nav px-safe">{children}</main>
      </PullToRefresh>
      <Fab />
      <BottomNav />
      <CreateSheets />
    </div>
  );
}

