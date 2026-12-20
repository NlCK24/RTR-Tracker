"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client/api";

export function Onboarding({ name, code: initialCode }: { name: string; code: string }) {
  const router = useRouter();
  const [tab, setTab] = useState<"create" | "join">(initialCode ? "join" : "create");
  const [hh, setHh] = useState(`${name} & `);
  const [withDemo, setWithDemo] = useState(true);
  const [code, setCode] = useState(initialCode);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      if (tab === "create") await api("/api/household", { method: "POST", json: { name: hh.trim(), withDemo, tzOffset: new Date().getTimezoneOffset(), timezone: Intl.DateTimeFormat().resolvedOptions().timeZone } });
      else await api("/api/household/join", { method: "POST", json: { code } });
      router.replace(tab === "create" ? "/more?invite=1" : "/calendar");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <p className="text-center text-lg">Hi {name} 👋</p>
      <div className="grid grid-cols-2 rounded-2xl bg-paper p-1 shadow-[var(--shadow-card)]">
        {(["create", "join"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`min-h-11 rounded-xl text-sm font-semibold ${tab === t ? "bg-brand text-white" : "text-ink-soft"}`}>
            {t === "create" ? "Start our space" : "Join my partner"}
          </button>
        ))}
      </div>
      <form onSubmit={go} className="card space-y-4 p-6">
        {tab === "create" ? (
          <>
            <label className="block">
              <span className="label">Name your household</span>
              <input className="field" required value={hh} onChange={(e) => setHh(e.target.value)} placeholder="Alex & Sam" />
            </label>
            <label className="flex items-start gap-3 rounded-xl bg-canvas p-3">
              <input type="checkbox" className="mt-1 h-5 w-5 accent-[var(--color-brand)]" checked={withDemo} onChange={(e) => setWithDemo(e.target.checked)} />
              <span className="text-sm">
                <span className="font-semibold">Fill it with demo data</span>
                <span className="block text-ink-soft">Sample events, chores, meals and lists so you can explore. Clear it any time in More → Settings.</span>
              </span>
            </label>
            <p className="text-sm text-ink-soft">Next you&apos;ll get an invite code to send your partner.</p>
          </>
        ) : (
          <label className="block">
            <span className="label">Invite code from your partner</span>
            <input className="field text-center font-mono text-2xl uppercase tracking-[.4em]" required maxLength={12} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABC123" autoCapitalize="characters" />
          </label>
        )}
        {err && <p className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{err}</p>}
        <button className="btn-primary w-full" disabled={busy}>{tab === "create" ? "Create household" : "Pair up 💞"}</button>
      </form>
    </div>
  );
}
