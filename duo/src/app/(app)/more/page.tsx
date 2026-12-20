"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/AppProvider";
import { Dot } from "@/components/Members";
import { IBell, IChevR, IHeart, ILogout, IStar } from "@/components/Icons";
import { api } from "@/lib/client/api";
import { refresh } from "@/lib/client/mutate";
import { COLOR_KEYS } from "@/lib/colors";
import { disablePush, enablePush, isIOS, isStandalone, pushSupported } from "@/lib/client/pwa";
import { getThemePref, setThemePref, type ThemePref } from "@/lib/client/theme";

function Row({ href, icon, title, sub, tint }: { href: string; icon: React.ReactNode; title: string; sub: string; tint: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 p-3 active:bg-canvas">
      <span className={`grid h-11 w-11 place-items-center rounded-2xl ${tint}`}>{icon}</span>
      <span className="flex-1">
        <span className="block font-semibold">{title}</span>
        <span className="text-sm text-ink-soft">{sub}</span>
      </span>
      <IChevR className="h-5 w-5 text-ink-faint" />
    </Link>
  );
}

export default function MorePage() {
  const { me, members, partner, toast } = useApp();
  const router = useRouter();
  const [code, setCode] = useState(me.household?.inviteCode ?? "");
  const [name, setName] = useState(me.user.name);
  const [hhName, setHhName] = useState(me.household?.name ?? "");
  const [push, setPush] = useState<"on" | "off" | "unsupported" | "needs-install">("off");
  const [standalone, setStandalone] = useState(true);
  const [theme, setTheme] = useState<ThemePref>("system");
  const myColor = members.find((m) => m.id === me.user.id)?.color ?? me.user.color;

  useEffect(() => {
    setStandalone(isStandalone());
    setTheme(getThemePref());
    if (!pushSupported()) setPush(isIOS() && !isStandalone() ? "needs-install" : "unsupported");
    else if (Notification.permission === "granted")
      navigator.serviceWorker.getRegistration().then((r) => r?.pushManager.getSubscription()).then((s) => setPush(s ? "on" : "off"));
  }, []);

  const link = typeof window !== "undefined" ? `${window.location.origin}/join/${code}` : "";

  async function share() {
    const text = `Join our Duo household! Code: ${code}`;
    if (navigator.share) await navigator.share({ title: "Join me on Duo", text, url: link }).catch(() => {});
    else {
      await navigator.clipboard.writeText(`${text}\n${link}`);
      toast("Invite copied 📋");
    }
  }

  async function togglePush() {
    try {
      if (push === "on") {
        await disablePush();
        setPush("off");
        return;
      }
      const r = await enablePush();
      if (r === "granted") {
        setPush("on");
        toast("Notifications on 🔔");
      } else if (r === "denied") toast("Notifications are blocked in your settings", "err");
      else setPush(r);
    } catch (e) {
      toast((e as Error).message, "err");
    }
  }

  async function saveProfile(patch: { name?: string; color?: string }) {
    await api("/api/me", { method: "PATCH", json: patch });
    refresh("/api/me");
  }

  async function demo(load: boolean) {
    if (!load && !confirm("Remove all demo events, chores, meals and lists? Your own data stays.")) return;
    await api("/api/household/demo", { method: load ? "POST" : "DELETE", json: load ? { tzOffset: new Date().getTimezoneOffset() } : undefined });
    toast(load ? "Demo data loaded" : "Demo data cleared ✨");
    refresh("/api");
  }

  async function useMyLocation() {
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        await api("/api/household", { method: "PATCH", json: { latitude: +p.coords.latitude.toFixed(2), longitude: +p.coords.longitude.toFixed(2) } });
        localStorage.removeItem("duo:coords");
        refresh("/api/me");
        toast("Weather location saved 🌤️");
      },
      () => toast("Location permission denied", "err"),
    );
  }

  return (
    <div className="space-y-5 px-3 pt-3">
      <div className="card divide-y divide-line overflow-hidden">
        <Row href="/more/rewards" icon={<IStar className="h-6 w-6 text-butter-ink" />} tint="bg-butter-soft" title="Rewards" sub="Stars, prizes & date-night picks" />
      </div>

      {/* Pairing */}
      <section className="card p-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold">
          <IHeart className="h-5 w-5 text-accent" /> {partner ? "Paired" : "Invite your partner"}
        </h2>
        {partner ? (
          <p className="mt-1 text-sm text-ink-soft">
            You and <strong>{partner.name}</strong> share {me.household?.name}. Everything syncs instantly between your phones.
          </p>
        ) : (
          <>
            <p className="mt-1 text-sm text-ink-soft">Send this code (or link) to your partner. They sign up, tap “Join my partner” and you&apos;re linked.</p>
            <div className="mt-3 rounded-2xl bg-canvas py-4 text-center font-mono text-3xl font-bold tracking-[.35em]">{code}</div>
            <div className="mt-3 flex gap-2">
              <button onClick={share} className="btn-primary flex-1">Share invite</button>
              <button
                onClick={async () => {
                  const r = await api<{ inviteCode: string }>("/api/household", { method: "PUT" });
                  setCode(r.inviteCode);
                }}
                className="btn-ghost"
              >
                New code
              </button>
            </div>
          </>
        )}
      </section>

      {/* Install + notifications */}
      {!standalone && (
        <section className="card bg-gradient-to-br from-brand-soft to-paper p-4">
          <h2 className="font-display text-lg font-semibold">📲 Add Duo to your home screen</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Open this page in <strong>Safari</strong>, tap <strong>Share</strong> → <strong>Add to Home Screen</strong>. Duo then opens full-screen like a real app, and notifications can be turned on.
          </p>
        </section>
      )}
      <section className="card flex items-center gap-3 p-4">
        <IBell className="h-6 w-6 text-ink-soft" />
        <div className="flex-1">
          <p className="font-semibold">Notifications</p>
          <p className="text-sm text-ink-soft">
            {push === "needs-install" ? "Add Duo to your Home Screen first (needs iOS 16.4 or later)." : push === "unsupported" ? "Not supported in this browser." : "New plans, assigned chores & reminders."}
          </p>
        </div>
        {(push === "on" || push === "off") && (
          <button onClick={togglePush} role="switch" aria-checked={push === "on"} className={`relative h-8 w-14 rounded-full transition ${push === "on" ? "bg-brand" : "bg-line"}`}>
            <span className={`absolute top-1 h-6 w-6 rounded-full bg-paper shadow transition-all ${push === "on" ? "left-7" : "left-1"}`} />
          </button>
        )}
      </section>

      {/* Settings */}
      <section className="card space-y-4 p-4">
        <h2 className="font-display text-lg font-semibold">Settings</h2>
        <div>
          <span className="label">Appearance</span>
          <div className="grid grid-cols-3 rounded-xl bg-canvas p-1" role="radiogroup" aria-label="Appearance">
            {(
              [
                ["system", "📱 Auto"],
                ["light", "☀️ Light"],
                ["dark", "🌙 Dark"],
              ] as const
            ).map(([v, label]) => (
              <button
                key={v}
                role="radio"
                aria-checked={theme === v}
                onClick={() => {
                  setTheme(v);
                  setThemePref(v);
                }}
                className={`min-h-10 rounded-lg text-sm font-semibold transition ${theme === v ? "bg-paper text-ink shadow-[var(--shadow-card)]" : "text-ink-soft"}`}
              >
                {label}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-faint">Auto follows your iPhone&apos;s Light/Dark setting.</p>
        </div>
        <label className="block">
          <span className="label">Your name</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() && name !== me.user.name && saveProfile({ name: name.trim() })} />
        </label>
        <div>
          <span className="label">Your color</span>
          <div className="flex flex-wrap gap-2">
            {COLOR_KEYS.filter((c) => c !== "mint").map((c) => (
              <button key={c} onClick={() => saveProfile({ color: c })} aria-label={c} aria-pressed={myColor === c} className={`grid h-11 w-11 place-items-center rounded-full ${myColor === c ? "ring-2 ring-ink ring-offset-2" : ""}`}>
                <Dot c={c} className="h-8 w-8" />
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-ink-faint">Shared (“Both”) items are always mint.</p>
        </div>
        <label className="block">
          <span className="label">Household name</span>
          <input
            className="field"
            value={hhName}
            onChange={(e) => setHhName(e.target.value)}
            onBlur={() => hhName.trim() && hhName !== me.household?.name && api("/api/household", { method: "PATCH", json: { name: hhName.trim() } }).then(() => refresh("/api/me"))}
          />
        </label>
        <button onClick={useMyLocation} className="btn-ghost w-full">🌤️ Use my location for weather</button>
        {me.household?.hasDemo ? (
          <button onClick={() => demo(false)} className="btn-danger w-full">Clear demo data</button>
        ) : (
          <button onClick={() => demo(true)} className="btn-ghost w-full">Load demo data</button>
        )}
        <button
          onClick={async () => {
            await api("/api/auth/logout", { method: "POST" });
            router.replace("/login");
          }}
          className="btn-ghost w-full"
        >
          <ILogout className="h-5 w-5" /> Sign out
        </button>
        <p className="text-center text-xs text-ink-faint">Signed in as {me.user.email}</p>
      </section>
    </div>
  );
}
