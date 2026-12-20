"use client";

import useSWR from "swr";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Avatar } from "@/components/Members";
import { IDownload, ISync, IUpload } from "@/components/Icons";
import { api } from "@/lib/client/api";
import { refresh } from "@/lib/client/mutate";

type Acc = { id: string; userId: string; provider: string; accountEmail: string | null; lastSyncedAt: string | null; lastError: string | null; watchExpiresAt: string | null; _count: { events: number } };
type Data = { accounts: Acc[]; providers: Record<string, boolean> };

const PROVIDERS = [
  { id: "GOOGLE", name: "Google Calendar", logo: "🟦" },
  { id: "APPLE", name: "Apple iCloud", logo: "🍎" },
  { id: "OUTLOOK", name: "Outlook", logo: "📧" },
  { id: "YAHOO", name: "Yahoo", logo: "🟪" },
];

function SyncInner() {
  const { me, toast } = useApp();
  const params = useSearchParams();
  const { data } = useSWR<Data>("/api/calendar/accounts");
  const [busy, setBusy] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (params.get("connected")) toast("Google Calendar connected ✓");
    if (params.get("error")) toast(`Couldn't connect: ${params.get("error")}`, "err");
  }, [params, toast]);

  async function syncNow(id: string) {
    setBusy(id);
    try {
      const r = await api<{ upserts: number; deletes: number }>(`/api/calendar/accounts/${id}`, { method: "POST" });
      toast(`Synced · ${r.upserts} updated, ${r.deletes} removed`);
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(null);
      refresh("/api/calendar", "/api/events");
    }
  }

  async function disconnect(id: string) {
    if (!confirm("Disconnect this calendar? Its events will be removed from Duo.")) return;
    await api(`/api/calendar/accounts/${id}`, { method: "DELETE" });
    refresh("/api/calendar", "/api/events");
  }

  async function importIcs(f: File) {
    const fd = new FormData();
    fd.append("file", f);
    fd.append("shared", String(shared));
    setBusy("ics");
    try {
      const r = await api<{ created: number; updated: number }>("/api/calendar/ics/import", { method: "POST", body: fd });
      toast(`Imported ${r.created} new, ${r.updated} updated`);
      refresh("/api/events");
    } catch (e) {
      toast((e as Error).message, "err");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5 px-3 pt-3">
      <section className="card divide-y divide-line">
        <h2 className="p-4 pb-3 font-display text-lg font-semibold">Connected calendars</h2>
        {data?.accounts.length === 0 && <p className="p-4 text-sm text-ink-soft">None yet. Connect yours below — each of you can connect your own.</p>}
        {data?.accounts.map((a) => (
          <div key={a.id} className="flex items-center gap-3 p-4">
            <Avatar id={a.userId} size={30} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold">{a.accountEmail ?? a.provider}</p>
              <p className="text-xs text-ink-soft">
                {a._count.events} events · {a.lastSyncedAt ? `synced ${new Date(a.lastSyncedAt).toLocaleString([], { hour: "numeric", minute: "2-digit", month: "short", day: "numeric" })}` : "never synced"}
                {a.watchExpiresAt && " · live"}
              </p>
              {a.lastError && <p className="mt-1 text-xs text-rose-600">{a.lastError}</p>}
            </div>
            {a.userId === me.user.id && (
              <div className="flex gap-1">
                <button onClick={() => syncNow(a.id)} disabled={busy === a.id} className="grid h-10 w-10 place-items-center rounded-full bg-canvas" aria-label="Sync now">
                  <ISync className={`h-5 w-5 ${busy === a.id ? "animate-spin" : ""}`} />
                </button>
                <button onClick={() => disconnect(a.id)} className="h-10 rounded-full bg-canvas px-3 text-xs font-semibold text-rose-600">Remove</button>
              </div>
            )}
          </div>
        ))}
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-display text-lg font-semibold">Add a calendar</h2>
        <div className="grid grid-cols-2 gap-2">
          {PROVIDERS.map((p) => {
            const ok = data?.providers[p.id];
            return p.id === "GOOGLE" && ok ? (
              <a key={p.id} href="/api/calendar/google/connect" className="card flex flex-col gap-1 p-3 ring-1 ring-line active:scale-[.98]">
                <span className="text-2xl">{p.logo}</span>
                <span className="text-sm font-semibold">{p.name}</span>
                <span className="text-xs text-brand-deep">Connect →</span>
              </a>
            ) : (
              <div key={p.id} className="flex flex-col gap-1 rounded-[var(--radius-card)] bg-canvas p-3 opacity-70">
                <span className="text-2xl grayscale">{p.logo}</span>
                <span className="text-sm font-semibold">{p.name}</span>
                <span className="text-xs text-ink-faint">{p.id === "GOOGLE" ? "Needs server setup" : "Coming soon · use .ics"}</span>
              </div>
            );
          })}
        </div>
        <p className="mt-3 text-xs text-ink-faint">Google events sync one-way into Duo (read-only here). OAuth tokens are encrypted and never leave the server.</p>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-display text-lg font-semibold">Import & export</h2>
        <label className="flex items-center gap-3 rounded-xl bg-canvas p-3 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[var(--color-brand)]" checked={shared} onChange={(e) => setShared(e.target.checked)} />
          Imported events belong to both of us
        </label>
        <button onClick={() => file.current?.click()} disabled={busy === "ics"} className="btn-ghost w-full">
          <IUpload className="h-5 w-5" /> {busy === "ics" ? "Importing…" : "Import .ics file"}
        </button>
        <input ref={file} type="file" accept=".ics,text/calendar" hidden onChange={(e) => e.target.files?.[0] && importIcs(e.target.files[0])} />
        <a href="/api/calendar/ics/export" className="btn-ghost w-full">
          <IDownload className="h-5 w-5" /> Export our calendar (.ics)
        </a>
        <a href={`/api/calendar/ics/export?who=${me.user.id}`} className="btn-ghost w-full">
          <IDownload className="h-5 w-5" /> Export just mine
        </a>
      </section>
    </div>
  );
}

export default function SyncPage() {
  return (
    <Suspense>
      <SyncInner />
    </Suspense>
  );
}
