import { requireHousehold, handle } from "@/lib/api";
import { bus, ensureListening, type Change } from "@/lib/realtime";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** Server-Sent Events stream of changes in the caller's household. */
export const GET = handle(async (req: Request) => {
  const { householdId } = await requireHousehold();
  await ensureListening();
  const enc = new TextEncoder();
  let cleanup = () => {};

  const stream = new ReadableStream({
    start(controller) {
      const send = (s: string) => {
        try {
          controller.enqueue(enc.encode(s));
        } catch {
          cleanup();
        }
      };
      const onChange = (c: Change) => {
        if (c.householdId === householdId) send(`data: ${JSON.stringify({ entity: c.entity, actorId: c.actorId, id: c.id })}\n\n`);
      };
      bus.on("change", onChange);
      const ping = setInterval(() => send(`: ping\n\n`), 25_000);
      send(`retry: 3000\n\n`);
      cleanup = () => {
        clearInterval(ping);
        bus.off("change", onChange);
      };
      req.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "content-type": "text/event-stream",
      "cache-control": "no-cache, no-transform",
      connection: "keep-alive",
      "x-accel-buffering": "no",
    },
  });
});
