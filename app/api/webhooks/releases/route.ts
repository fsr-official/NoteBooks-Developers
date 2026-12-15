import { NextResponse } from "next/server";
import { createHmac } from "node:crypto";
import { announceRelease } from "../../releases/hub";

/**
 * POST /api/webhooks/releases
 *
 * Signed release notification webhook consumed by the release workflow after a
 * GitHub Release is published. Expects an HMAC-SHA256 signature in the
 * `X-NoteBooks-Signature` header (`sha256=<hex>`) computed with the shared
 * secret NOTEBOOKS_RELEASE_WEBHOOK_SECRET, and a JSON body such as:
 *
 *   {
 *     "tag": "v1.2.3",
 *     "version": "1.2.3",
 *     "repository": "fsr-official/NoteBooks-Electron",
 *     "release_url": "https://github.com/fsr-official/NoteBooks-Electron/releases/tag/v1.2.3",
 *     "published_at": "2026-12-15T00:00:00Z"
 *   }
 *
 * Valid notifications are fanned out to connected SSE clients
 * (GET /api/releases/stream) and answered with HTTP 202, mirroring the
 * repository update webhook contract used by .github/workflows/reusable-content-update.yml.
 */
export const dynamic = "force-dynamic";

interface ReleasePayload {
  tag: unknown;
  version: unknown;
  repository: unknown;
  release_url: unknown;
  published_at: unknown;
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.length > 0;
}

function coerceAnnouncement(payload: unknown): ReleaseAnnouncementInput {
  const object = payload as ReleasePayload | null;
  if (!object || typeof object !== "object") {
    throw new Error("webhook payload must be a JSON object");
  }
  if (!isNonEmptyString(object.tag)) {
    throw new Error('webhook payload must include a non-empty "tag"');
  }
  return {
    tag: object.tag,
    version: isNonEmptyString(object.version) ? object.version : object.tag,
    repository: isNonEmptyString(object.repository) ? object.repository : "",
    release_url: isNonEmptyString(object.release_url) ? object.release_url : "",
    published_at: isNonEmptyString(object.published_at)
      ? object.published_at
      : new Date().toISOString(),
  };
}

interface ReleaseAnnouncementInput {
  tag: string;
  version: string;
  repository: string;
  release_url: string;
  published_at: string;
}

export async function POST(request: Request): Promise<Response> {
  const secret = process.env.NOTEBOOKS_RELEASE_WEBHOOK_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "release webhook is not configured" },
      { status: 503 },
    );
  }

  const signature = request.headers.get("x-notebooks-signature") ?? "";
  const body = await request.text();

  const digest = `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;
  if (
    !signature ||
    signature.length !== digest.length ||
    !timingSafeEqual(digest, signature)
  ) {
    return NextResponse.json({ error: "invalid webhook signature" }, { status: 401 });
  }

  let payload: unknown;
  try {
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "invalid webhook payload" }, { status: 400 });
  }

  let announcement: ReleaseAnnouncementInput;
  try {
    announcement = coerceAnnouncement(payload);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "invalid webhook payload" },
      { status: 400 },
    );
  }

  announceRelease({
    tag: announcement.tag,
    version: announcement.version,
    repository: announcement.repository,
    release_url: announcement.release_url,
    published_at: announcement.published_at,
    received_at: new Date().toISOString(),
  });

  return NextResponse.json({ status: "queued", tag: announcement.tag }, { status: 202 });
}

function timingSafeEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a, "utf8");
  const bufferB = Buffer.from(b, "utf8");
  if (bufferA.length !== bufferB.length) return false;
  // eslint-disable-next-line no-bitwise
  let difference = 0;
  for (let index = 0; index < bufferA.length; index++) {
    difference |= bufferA[index] ^ bufferB[index];
  }
  return difference === 0;
}
