"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client/api";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setBusy(true);
    try {
      const r = await api<{ hasHousehold?: boolean }>(`/api/auth/${mode}`, { method: "POST", json: mode === "login" ? { email: f.email, password: f.password } : f });
      const dest = next && next.startsWith("/") && !next.startsWith("//") ? next : mode === "signup" || !r.hasHousehold ? "/onboarding" : "/calendar";
      router.replace(dest);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-6">
      {mode === "signup" && (
        <label className="block">
          <span className="label">Your name</span>
          <input className="field" autoComplete="given-name" required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </label>
      )}
      <label className="block">
        <span className="label">Email</span>
        <input className="field" type="email" inputMode="email" autoComplete="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
      </label>
      <label className="block">
        <span className="label">Password</span>
        <input className="field" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"} minLength={mode === "signup" ? 8 : 1} required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />
      </label>
      {err && <p className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{err}</p>}
      <button className="btn-primary w-full" disabled={busy}>{mode === "login" ? "Sign in" : "Create account"}</button>
      <p className="text-center text-sm text-ink-soft">
        {mode === "login" ? (
          <>New here? <Link className="font-semibold text-brand-deep" href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Create an account</Link></>
        ) : (
          <>Already have one? <Link className="font-semibold text-brand-deep" href={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`}>Sign in</Link></>
        )}
      </p>
    </form>
  );
}
