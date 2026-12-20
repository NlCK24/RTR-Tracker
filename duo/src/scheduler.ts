// Built-in reminders scheduler: no external cron needed on a long-running host.
import { runReminders } from "./lib/reminders";

if (process.env.DISABLE_SCHEDULER !== "1" && process.env.NEXT_PHASE !== "phase-production-build") {
  const g = globalThis as unknown as { duoScheduler?: boolean };
  if (!g.duoScheduler) {
    g.duoScheduler = true;
    const tick = () =>
      runReminders().catch((e) => console.error("[scheduler] reminders failed:", e instanceof Error ? e.message : e));
    setTimeout(tick, 15_000); // let the server finish booting
    setInterval(tick, 60_000);
    console.log("[scheduler] reminders every 60s");
  }
}
