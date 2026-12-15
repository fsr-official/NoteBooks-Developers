# NoteBooks release process

This document describes how NoteBooks desktop releases are engineered, published,
and signaled to clients. It covers Phase O of the desktop/mobile update &
distribution plan.

## In scope

- GitHub Releases as the artifact source for Electron auto-update.
- The `/download` page listing available releases (desktop installers + mobile web client).
- A signed backend webhook that announces a new release.
- A server-sent events (SSE) endpoint that streams release announcements to clients.
- Background download + opt-in auto-update is implemented in the Electron shell;
  this document describes the signaling surface it consumes.

## Roles and repositories

| Repository | Role |
| --- | --- |
| `fsr-official/NoteBooks-Electron` | Builds and publishes the desktop installers; tag `v*` triggers releases. |
| `fsr-official/NoteBooks-Developers` | Hosts `/download`, the release webhook, the SSE stream, and this document. |
| `fsr-official/NoteBooks-Backend` | Holds secrets and database access; consumes the release webhook. |

## Cutting a release

1. On `main` of `fsr-official/NoteBooks-Electron`, create and push an annotated
   tag: `git tag v1.2.3 && git push origin v1.2.3`.
2. The tag push starts `.github/workflows/release.yml` in the workspace root:
   - `build`: builds the Client static export and packages Electron for macOS,
     Windows, and Linux with electron-builder (AppImage on Linux, DMG + ZIP on
     macOS, NSIS + portable on Windows).
   - `release`: creates and publishes the GitHub Release in
     `fsr-official/NoteBooks-Electron` with all platform artifacts attached.
   - `notify`: sends a signed webhook (`X-NoteBooks-Signature: sha256=…`) to the
     release webhook URL, expecting HTTP 202 with `{status: "queued"}`.
3. Secrets required by the workflow:
   - `RELEASES_TOKEN` — GitHub token with repo scope for
     `fsr-official/NoteBooks-Electron` (used as `GITHUB_TOKEN` by the release
     job).
   - `NOTEBOOKS_RELEASE_WEBHOOK_URL` — webhook endpoint URL.
   - `NOTEBOOKS_RELEASE_WEBHOOK_SECRET` — HMAC-SHA256 secret shared with the
     webhook handler.

## Webhook: POST /api/webhooks/releases

Implemented in `app/api/webhooks/releases/route.ts`.

The handler verifies the `X-NoteBooks-Signature` header (HMAC-SHA256 of the raw
body with `NOTEBOOKS_RELEASE_WEBHOOK_SECRET`, compared in constant time), parses
the JSON payload, and fans the announcement out to the SSE hub. Responses:

- `202 {status: "queued", tag}` — announcement queued and broadcast.
- `401` — missing or invalid signature.
- `400` — malformed payload or missing `tag`.
- `503` — webhook secret not configured.

Expected payload:

```json
{
  "tag": "v1.2.3",
  "version": "1.2.3",
  "repository": "fsr-official/NoteBooks-Electron",
  "release_url": "https://github.com/fsr-official/NoteBooks-Electron/releases/tag/v1.2.3",
  "published_at": "2026-12-15T00:00:00Z"
}
```

`version` defaults to `tag` when omitted.

## SSE stream: GET /api/releases/stream

Implemented in `app/api/releases/stream/route.ts` with the shared hub at
`app/api/releases/hub.ts`.

Returns `text/event-stream`. Events:

- `connected` — `{"type":"connected"}` once the connection is established.
- `release.available` — the release announcement object above, keyed by `id: <tag>`.

New connections replay recent announcements so a reconnecting client does not
miss a release. The stream is a single-server-process fan-out: every connected
client receives every announcement published while connected.

## /download page

Implemented in `app/download/page.tsx`.

The page fetches non-draft releases from the GitHub repository behind
`NEXT_PUBLIC_NOTEBOOKS_GITHUB_RELEASES_URL` (default:
`https://github.com/NoteBooks-Project/NoteBooks-Electron/releases/latest`), renders
the latest release first with per-platform installer links (macOS DMG/ZIP,
Windows NSIS/Portable, Linux AppImage), then earlier releases. Drafts and
pre-releases are not listed; the GitHub Releases link remains the fallback when
the API is unavailable.

Mobile users are directed to the web client (`NEXT_PUBLIC_NOTEBOOKS_WEB_APP_URL`);
there is no native mobile Electron build.

## Auto-update signaling

The desktop Electron shell polls the SSE stream (or consumes webhook-delivered
pushes) to learn about new releases. When a `release.available` event carries a
tag newer than the installed version, the app offers a background download; the
user opts in before install. See `NoteBooks-Electron` for the client-side
auto-update implementation.

## Rollback

A published release cannot be unpublished safely if clients have already
consumed it. To retract a release:

1. Draft the GitHub Release (or delete it) so new downloads no longer surface it.
2. Push a new tag (e.g. `v1.2.4`) with the safe build; clients pick it up through
   the same webhook + SSE flow.
3. Do not reuse an existing tag name.

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_NOTEBOOKS_GITHUB_RELEASES_URL` | `…/NoteBooks-Electron/releases/latest` | GitHub Releases URL consumed by `/download`. |
| `NEXT_PUBLIC_NOTEBOOKS_WEB_APP_URL` | `/` | Web client URL for mobile/desktop web users. |
| `NOTEBOOKS_RELEASE_WEBHOOK_SECRET` | (required) | Shared HMAC secret for the release webhook. |
