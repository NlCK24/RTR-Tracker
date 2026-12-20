import "server-only";
import type { CalendarAccount } from "@prisma/client";
import { db } from "../db";
import { decrypt, encrypt, token as randomToken } from "../crypto";
import type { CalendarAdapter, NormalizedEvent, SyncResult, TokenSet } from "./types";

// Plain REST (no googleapis SDK) to keep the server bundle small.
const AUTH = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN = "https://oauth2.googleapis.com/token";
const API = "https://www.googleapis.com/calendar/v3";
const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/calendar.readonly"];

function cfg() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  const app = process.env.APP_URL;
  if (!id || !secret || !app) throw new Error("Google Calendar is not configured (GOOGLE_CLIENT_ID/SECRET, APP_URL).");
  return { id, secret, redirect: `${app}/api/calendar/google/callback`, app };
}

export function googleConfigured() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.APP_URL);
}

/** Return a valid access token, refreshing (and persisting) when close to expiry. */
async function accessToken(acc: CalendarAccount): Promise<string> {
  if (acc.accessTokenEnc && acc.tokenExpiresAt && acc.tokenExpiresAt.getTime() > Date.now() + 60_000)
    return decrypt(acc.accessTokenEnc);
  if (!acc.refreshTokenEnc) throw new Error("Google access expired; please reconnect.");
  const { id, secret } = cfg();
  const r = await fetch(TOKEN, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: id,
      client_secret: secret,
      refresh_token: decrypt(acc.refreshTokenEnc),
      grant_type: "refresh_token",
    }),
  });
  const j = await r.json();
  if (!r.ok) throw new Error(`Token refresh failed: ${j.error ?? r.status}`);
  const expiresAt = new Date(Date.now() + j.expires_in * 1000);
  await db.calendarAccount.update({
    where: { id: acc.id },
    data: { accessTokenEnc: encrypt(j.access_token), tokenExpiresAt: expiresAt },
  });
  return j.access_token as string;
}

type GEvent = {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  location?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
};

function normalize(e: GEvent): NormalizedEvent | null {
  if (!e.start || !e.end) return null;
  const allDay = Boolean(e.start.date);
  return {
    externalId: e.id,
    title: e.summary || "(busy)",
    notes: e.description ?? null,
    location: e.location ?? null,
    allDay,
    start: new Date(allDay ? `${e.start.date}T00:00:00Z` : e.start.dateTime!),
    end: new Date(allDay ? `${e.end.date}T00:00:00Z` : e.end.dateTime!),
  };
}

export const google: CalendarAdapter = {
  provider: "GOOGLE",

  authUrl(state) {
    const { id, redirect } = cfg();
    const p = new URLSearchParams({
      client_id: id,
      redirect_uri: redirect,
      response_type: "code",
      scope: SCOPES.join(" "),
      access_type: "offline",
      prompt: "consent", // guarantees a refresh_token
      include_granted_scopes: "true",
      state,
    });
    return `${AUTH}?${p}`;
  },

  async exchangeCode(code): Promise<TokenSet> {
    const { id, secret, redirect } = cfg();
    const r = await fetch(TOKEN, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: redirect, grant_type: "authorization_code" }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`Code exchange failed: ${j.error ?? r.status}`);
    let email: string | null = null;
    if (j.id_token) {
      try {
        email = JSON.parse(Buffer.from(j.id_token.split(".")[1], "base64url").toString()).email ?? null;
      } catch {}
    }
    return { accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: new Date(Date.now() + j.expires_in * 1000), email };
  },

  async pull(acc): Promise<SyncResult> {
    const at = await accessToken(acc);
    const upserts: NormalizedEvent[] = [];
    const deletes: string[] = [];
    let full = !acc.syncToken;
    let pageToken: string | undefined;
    let nextSyncToken: string | null = null;

    const base = () => {
      const p = new URLSearchParams({ singleEvents: "true", maxResults: "250", showDeleted: "true" });
      if (!full && acc.syncToken) p.set("syncToken", acc.syncToken);
      else {
        // Initial window: 30 days back, 1 year forward.
        p.set("timeMin", new Date(Date.now() - 30 * 864e5).toISOString());
        p.set("timeMax", new Date(Date.now() + 365 * 864e5).toISOString());
      }
      if (pageToken) p.set("pageToken", pageToken);
      return p;
    };

    for (let guard = 0; guard < 40; guard++) {
      const r = await fetch(`${API}/calendars/${encodeURIComponent(acc.calendarId)}/events?${base()}`, {
        headers: { authorization: `Bearer ${at}` },
      });
      if (r.status === 410) {
        // Sync token expired: start over with a full listing.
        full = true;
        pageToken = undefined;
        upserts.length = 0;
        deletes.length = 0;
        acc = { ...acc, syncToken: null };
        continue;
      }
      const j = await r.json();
      if (!r.ok) throw new Error(`Google list failed: ${j.error?.message ?? r.status}`);
      for (const e of (j.items ?? []) as GEvent[]) {
        if (e.status === "cancelled") deletes.push(e.id);
        else {
          const n = normalize(e);
          if (n) upserts.push(n);
        }
      }
      pageToken = j.nextPageToken;
      if (!pageToken) {
        nextSyncToken = j.nextSyncToken ?? null;
        break;
      }
    }
    return { upserts, deletes, nextSyncToken, full };
  },

  async watch(acc) {
    if (process.env.GOOGLE_ENABLE_WEBHOOKS !== "1") return null;
    const { app } = cfg();
    const at = await accessToken(acc);
    const channelId = crypto.randomUUID();
    const tok = randomToken(24);
    const r = await fetch(`${API}/calendars/${encodeURIComponent(acc.calendarId)}/events/watch`, {
      method: "POST",
      headers: { authorization: `Bearer ${at}`, "content-type": "application/json" },
      body: JSON.stringify({ id: channelId, type: "web_hook", address: `${app}/api/calendar/google/webhook`, token: tok }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(`Google watch failed: ${j.error?.message ?? r.status}`);
    return { channelId, resourceId: j.resourceId, token: tok, expiresAt: new Date(Number(j.expiration)) };
  },

  async stopWatch(acc) {
    if (!acc.watchChannelId || !acc.watchResourceId) return;
    const at = await accessToken(acc).catch(() => null);
    if (!at) return;
    await fetch(`${API}/channels/stop`, {
      method: "POST",
      headers: { authorization: `Bearer ${at}`, "content-type": "application/json" },
      body: JSON.stringify({ id: acc.watchChannelId, resourceId: acc.watchResourceId }),
    }).catch(() => {});
  },

  async revoke(acc) {
    const t = acc.refreshTokenEnc ? decrypt(acc.refreshTokenEnc) : acc.accessTokenEnc ? decrypt(acc.accessTokenEnc) : null;
    if (t) await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t)}`, { method: "POST" }).catch(() => {});
  },
};
