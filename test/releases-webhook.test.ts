import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import { GET } from "../app/api/releases/stream/route";
import { POST } from "../app/api/webhooks/releases/route";

const secret = "phase-o-webhook-test-secret";
process.env.NOTEBOOKS_RELEASE_WEBHOOK_SECRET = secret;

function signedRequest(body: string, signatureOverride?: string): Request {
  const signature =
    signatureOverride ??
    `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;
  return new Request("http://localhost/api/webhooks/releases", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-notebooks-signature": signature,
    },
    body,
  });
}

describe("release webhook", () => {
  it("accepts a signed release payload and answers 202", async () => {
    const payload = {
      tag: "v1.2.3",
      version: "1.2.3",
      repository: "fsr-official/NoteBooks-Electron",
      release_url: "https://github.com/fsr-official/NoteBooks-Electron/releases/tag/v1.2.3",
      published_at: "2026-12-15T00:00:00Z",
    };
    const response = await POST(signedRequest(JSON.stringify(payload)));
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ status: "queued", tag: "v1.2.3" });
  });

  it("derives version from tag when version is omitted", async () => {
    const payload = { tag: "v2.0.0-rc.1" };
    const response = await POST(signedRequest(JSON.stringify(payload)));
    expect(response.status).toBe(202);
    const body = (await response.json()) as { tag: string };
    expect(body.tag).toBe("v2.0.0-rc.1");
  });

  it("rejects a request with an invalid signature", async () => {
    const response = await POST(
      signedRequest(JSON.stringify({ tag: "v1.2.3" }), "sha256=deadbeef"),
    );
    expect(response.status).toBe(401);
  });

  it("rejects a malformed payload", async () => {
    const response = await POST(
      signedRequest("not-json", `sha256=${createHmac("sha256", secret).update("not-json", "utf8").digest("hex")}`),
    );
    expect(response.status).toBe(400);
  });

  it("rejects a payload without a tag", async () => {
    const body = JSON.stringify({ version: "1.2.3" });
    const response = await POST(
      signedRequest(body, `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`),
    );
    expect(response.status).toBe(400);
  });
});

describe("release stream", () => {
  it("opens an SSE stream with the expected content type", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/event-stream");
    expect(response.headers.get("cache-control")).toContain("no-cache");
  });
});
