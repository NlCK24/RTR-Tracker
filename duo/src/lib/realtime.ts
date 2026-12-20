import "server-only";
import { EventEmitter } from "events";
import { Client } from "pg";
import { db } from "./db";

/**
 * Realtime fan-out.
 *  - Writers call `publish()`, which runs `pg_notify` so every app instance hears it.
 *  - Each instance keeps ONE LISTEN connection and re-emits on a local EventEmitter.
 *  - /api/realtime streams matching household events to phones over SSE.
 * Works on any long-running Node host; on serverless the SSE stream simply
 * reconnects (EventSource does this automatically).
 */
export type Entity = "events" | "tasks" | "meals" | "lists" | "photos" | "rewards" | "household";
export type Change = { householdId: string; entity: Entity; actorId?: string; id?: string };

const CHANNEL = "duo_changes";
const g = globalThis as unknown as { duoBus?: EventEmitter; duoListen?: Promise<void> };
export const bus = g.duoBus ?? (g.duoBus = new EventEmitter().setMaxListeners(1000));

export function ensureListening() {
  if (g.duoListen) return g.duoListen;
  g.duoListen = (async () => {
    const client = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
    client.on("notification", (msg) => {
      try {
        bus.emit("change", JSON.parse(msg.payload || "{}") as Change);
      } catch {}
    });
    client.on("error", (err) => {
      console.error("[realtime] listener error, reconnecting", err.message);
      g.duoListen = undefined;
      setTimeout(ensureListening, 2000);
    });
    await client.connect();
    await client.query(`LISTEN ${CHANNEL}`);
  })().catch((e) => {
    console.error("[realtime] could not LISTEN", e);
    g.duoListen = undefined;
  });
  return g.duoListen;
}

export async function publish(change: Change) {
  try {
    await db.$executeRaw`SELECT pg_notify(${CHANNEL}, ${JSON.stringify(change)})`;
  } catch (e) {
    // Fall back to local-only fan-out (single instance dev setups).
    bus.emit("change", change);
  }
}
