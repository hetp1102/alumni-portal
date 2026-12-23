import { auth } from "@/auth";
import { prisma } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const POLL_MS = 4_000;
const MAX_LIFETIME_MS = 55_000; // the browser reconnects and resumes from Last-Event-ID

export async function GET(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return new Response("Unauthorized", { status: 401 });

  const lastId = req.headers.get("last-event-id");
  let cursor = lastId ? new Date(lastId) : new Date();
  if (Number.isNaN(cursor.getTime())) cursor = new Date();

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const interval: ReturnType<typeof setInterval> | undefined;
      const timeout: ReturnType<typeof setTimeout> | undefined;

      const send = (chunk: string) => {
        if (!closed) controller.enqueue(encoder.encode(chunk));
      };
      const stop = () => {
        if (closed) return;
        closed = true;
        if (interval) clearInterval(interval);
        if (timeout) clearTimeout(timeout);
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };
      const tick = async () => {
        try {
          const rows = await prisma.notification.findMany({ where: { userId, createdAt: { gt: cursor } }, orderBy: { createdAt: "asc" }, take: 20 });
          for (const n of rows) {
            cursor = n.createdAt;
            send(`id: ${n.createdAt.toISOString()}\nevent: notification\ndata: ${JSON.stringify({ id: n.id, title: n.title, body: n.body, href: n.href })}\n\n`);
          }
          if (rows.length === 0) send(": ping\n\n");
        } catch (err) {
          console.error("[sse] poll failed", err);
        }
      };

      send("retry: 5000\n\n");
      interval = setInterval(tick, POLL_MS);
      timeout = setTimeout(stop, MAX_LIFETIME_MS);
      req.signal.addEventListener("abort", stop);
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", Connection: "keep-alive", "X-Accel-Buffering": "no" },
  });
}
