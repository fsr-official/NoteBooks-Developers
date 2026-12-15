import { NextResponse } from "next/server";
import {
  announcementBytes,
  recentAnnouncements,
  registerClient,
  unregisterClient,
  welcomeBytes,
} from "../hub";

/**
 * GET /api/releases/stream
 *
 * Server-sent events stream that notifies connected clients whenever a new
 * release is published. Events:
 *
 *   event: connected
 *   data: {"type":"connected"}
 *
 *   event: release.available
 *   data: {"tag":"v1.2.3","version":"1.2.3","repository":"...","release_url":"...","published_at":"...","received_at":"..."}
 *
 * Clients reconnect with `Last-Event-ID` to resume after the last missed
 * announcement id; reconnects also replay recent announcements so no release
 * is missed after a brief disconnect.
 */
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const encoder = new TextEncoder();
  const client = registerClient();
  let controller: ReadableStreamDefaultController<Uint8Array>;

  const stream = new ReadableStream<Uint8Array>({
    start(c) {
      controller = c;
      client.controller = c;
      c.enqueue(welcomeBytes(encoder));
      for (const announcement of recentAnnouncements()) {
        c.enqueue(announcementBytes(encoder, announcement));
      }
    },
    cancel() {
      unregisterClient(client);
    },
  });

  return new NextResponse(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
