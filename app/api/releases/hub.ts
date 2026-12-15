/**
 * In-memory hub for release availability notifications.
 *
 * The release webhook (app/api/webhooks/releases) pushes announcements here,
 * and the SSE stream (app/api/releases/stream) fans them out to connected
 * clients (the desktop auto-update checker and the /download page).
 *
 * This is a single-server-process fan-out: every announcement is broadcast to
 * every client currently attached to the stream. Announcements are replayed
 * to newly connected clients so a reconnect does not miss a release.
 */

export interface ReleaseAnnouncement {
  tag: string;
  version: string;
  repository: string;
  release_url: string;
  published_at: string;
  received_at: string;
}

const MAX_ANNOUNCEMENTS = 50;
const announcements: ReleaseAnnouncement[] = [];

type SSEClient = {
  controller: ReadableStreamDefaultController<Uint8Array>;
  encoder: TextEncoder;
};
const clients = new Set<SSEClient>();

function encodeEvent(
  data: unknown,
  options?: { event?: string; id?: string },
): string {
  const lines: string[] = [];
  if (options?.id) lines.push(`id: ${String(options.id)}`);
  if (options?.event) lines.push(`event: ${String(options.event)}`);
  const payload = JSON.stringify(data);
  for (const line of payload.split("\n")) lines.push(`data: ${line}`);
  lines.push("");
  return lines.join("\n");
}

/**
 * Publish a release announcement. Broadcast to every connected SSE client and
 * remember it for replay to clients that connect later.
 */
export function announceRelease(announcement: ReleaseAnnouncement): void {
  const record: ReleaseAnnouncement = {
    ...announcement,
    received_at: new Date().toISOString(),
  };
  announcements.unshift(record);
  if (announcements.length > MAX_ANNOUNCEMENTS) announcements.pop();

  const message = encodeEvent(record, { event: "release.available", id: record.tag });
  const bytes = new TextEncoder().encode(message);
  for (const client of clients) {
    try {
      client.controller.enqueue(bytes);
    } catch {
      clients.delete(client);
    }
  }
}

/** Announcements most recently first, for replay to new connections. */
export function recentAnnouncements(): ReleaseAnnouncement[] {
  return announcements.slice();
}

/** Register a client and send its welcome event plus replayed announcements. */
export function registerClient(): SSEClient {
  const client: SSEClient = {
    controller: undefined as unknown as ReadableStreamDefaultController<Uint8Array>,
    encoder: new TextEncoder(),
  };
  clients.add(client);
  return client;
}

/** Drop a client from the broadcast set. */
export function unregisterClient(client: SSEClient): void {
  clients.delete(client);
}

export function welcomeBytes(encoder: TextEncoder): Uint8Array {
  return encoder.encode(
    encodeEvent({ type: "connected" }, { event: "connected", id: "connected" }),
  );
}

export function announcementBytes(
  encoder: TextEncoder,
  announcement: ReleaseAnnouncement,
): Uint8Array {
  return encoder.encode(
    encodeEvent(announcement, {
      event: "release.available",
      id: announcement.tag,
    }),
  );
}
