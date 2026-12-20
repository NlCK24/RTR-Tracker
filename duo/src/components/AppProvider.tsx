"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import useSWR, { SWRConfig, useSWRConfig } from "swr";
import { fetcher } from "@/lib/client/api";
import type { Me, Member } from "@/lib/client/types";
import { SHARED_COLOR } from "@/lib/colors";

export type Filter = "all" | string; // "all" or a member id
export type CreateKind = "event" | "task" | "meal" | "item";
type Toast = { id: number; text: string; tone?: "ok" | "err" };

type Ctx = {
  me: Me;
  members: Member[];
  member: (id: string | null | undefined) => Member | undefined;
  partner: Member | undefined;
  /** Color key for a set of assignees: one person => their color, else shared. */
  colorFor: (assigneeIds: string[], override?: string | null) => string;
  filter: Filter;
  setFilter: (f: Filter) => void;
  /** Does this item pass the header member filter? Shared items always do. */
  visible: (assigneeIds: string[]) => boolean;
  create: { kind: CreateKind | null; preset?: Record<string, unknown> };
  openCreate: (kind: CreateKind | "menu", preset?: Record<string, unknown>) => void;
  closeCreate: () => void;
  menuOpen: boolean;
  setMenuOpen: (b: boolean) => void;
  toast: (text: string, tone?: "ok" | "err") => void;
  connected: boolean;
};

const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => {
  const c = useContext(AppCtx);
  if (!c) throw new Error("useApp outside AppProvider");
  return c;
};

const ENTITY_KEYS: Record<string, string[]> = {
  events: ["/api/events"],
  tasks: ["/api/tasks", "/api/rewards"],
  meals: ["/api/meals"],
  lists: ["/api/lists"],
  photos: ["/api/photos"],
  rewards: ["/api/rewards"],
  household: ["/api/me", "/api/calendar/accounts"],
};

/** Subscribe to the household SSE stream and revalidate matching SWR keys. */
function useRealtime(myId: string) {
  const { mutate } = useSWRConfig();
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    let es: EventSource | null = null;
    let closed = false;
    const open = () => {
      if (closed) return;
      es = new EventSource("/api/realtime");
      es.onopen = () => setConnected(true);
      es.onerror = () => setConnected(false); // EventSource auto-reconnects
      es.onmessage = (m) => {
        try {
          const { entity, actorId } = JSON.parse(m.data) as { entity: string; actorId?: string };
          // Our own writes already updated optimistically; still revalidate to converge.
          const prefixes = ENTITY_KEYS[entity] ?? [];
          const delay = actorId === myId ? 250 : 0;
          setTimeout(() => mutate((k) => typeof k === "string" && prefixes.some((p) => k.startsWith(p))), delay);
        } catch {}
      };
    };
    open();
    const onVis = () => {
      if (document.visibilityState === "visible") {
        // Phones suspend sockets in the background: refresh everything on return.
        mutate(() => true);
        if (!es || es.readyState === EventSource.CLOSED) open();
      }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      closed = true;
      es?.close();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [mutate, myId]);
  return connected;
}

function Inner({ me, children }: { me: Me; children: React.ReactNode }) {
  const { data } = useSWR<Me>("/api/me", { fallbackData: me });
  const cur = data ?? me;
  const [filter, setFilterState] = useState<Filter>("all");
  const [create, setCreate] = useState<Ctx["create"]>({ kind: null });
  const [menuOpen, setMenuOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const n = useRef(0);
  const connected = useRealtime(cur.user.id);

  useEffect(() => {
    const saved = localStorage.getItem("duo:filter");
    if (saved) setFilterState(saved);
  }, []);
  const setFilter = useCallback((f: Filter) => {
    setFilterState(f);
    localStorage.setItem("duo:filter", f);
  }, []);

  const toast = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    const id = ++n.current;
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  }, []);

  const value = useMemo<Ctx>(() => {
    const members = cur.members;
    const member = (id: string | null | undefined) => members.find((m) => m.id === id);
    return {
      me: cur,
      members,
      member,
      partner: members.find((m) => m.id !== cur.user.id),
      colorFor: (ids, override) => override || (ids.length === 1 ? member(ids[0])?.color ?? SHARED_COLOR : SHARED_COLOR),
      filter,
      setFilter,
      visible: (ids) => filter === "all" || ids.length === 0 || ids.includes(filter),
      create,
      openCreate: (kind, preset) => {
        if (kind === "menu") setMenuOpen(true);
        else {
          setMenuOpen(false);
          setCreate({ kind, preset });
        }
      },
      closeCreate: () => setCreate({ kind: null }),
      menuOpen,
      setMenuOpen,
      toast,
      connected,
    };
  }, [cur, filter, setFilter, create, menuOpen, toast, connected]);

  return (
    <AppCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 z-[80] flex flex-col items-center gap-2 px-4" style={{ top: "calc(var(--safe-top) + 12px)" }}>
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`animate-rise rounded-full px-4 py-2 text-sm font-medium shadow-[var(--shadow-float)] ${t.tone === "err" ? "bg-rose-600 text-white" : "bg-ink text-white"}`}>
            {t.text}
          </div>
        ))}
      </div>
    </AppCtx.Provider>
  );
}

export function AppProvider({ me, children }: { me: Me; children: React.ReactNode }) {
  return (
    <SWRConfig value={{ fetcher, revalidateOnFocus: true, dedupingInterval: 1500, keepPreviousData: true }}>
      <Inner me={me}>{children}</Inner>
    </SWRConfig>
  );
}
