import Link from "next/link";

/**
 * Download landing page for NoteBooks.
 *
 * Desktop users download the Electron installer from GitHub Releases.
 * Mobile users open the NoteBooks web client in a browser (Electron is
 * desktop-only; there is no native mobile build in scope).
 *
 * The page lists releases published to the GitHub repository behind
 * NEXT_PUBLIC_NOTEBOOKS_GITHUB_RELEASES_URL, grouped by platform, with the
 * latest release first. Configure the web app URL via
 * NEXT_PUBLIC_NOTEBOOKS_WEB_APP_URL.
 */
export const dynamic = "force-dynamic";

interface GitHubAsset {
  name: string;
  size: number;
  browser_download_url: string;
}

interface GitHubRelease {
  tag_name: string;
  name: string | null;
  published_at: string;
  html_url: string;
  draft: boolean;
  prerelease: boolean;
  assets: GitHubAsset[];
}

interface PlatformRelease {
  label: string;
  url: string;
  size: number;
}

interface ReleaseView {
  tag: string;
  title: string;
  publishedAt: string;
  url: string;
  prerelease: boolean;
  platforms: PlatformRelease[];
}

const LATEST_RELEASES_URL =
  process.env.NEXT_PUBLIC_NOTEBOOKS_GITHUB_RELEASES_URL ??
  "https://github.com/NoteBooks-Project/NoteBooks-Electron/releases/latest";
const WEB_APP_URL = process.env.NEXT_PUBLIC_NOTEBOOKS_WEB_APP_URL ?? "/";

const PLATFORMS: Record<string, { label: string; patterns: RegExp[] }> = {
  macos: { label: "macOS", patterns: [/\.dmg$/i, /\.zip$/i] },
  windows: { label: "Windows", patterns: [/\.(msi|exe|msix)$/i] },
  linux: { label: "Linux", patterns: [/\.AppImage$/i] },
};

function apiUrlFromReleasesUrl(url: string): string | null {
  const match = url.match(/^https:\/\/github\.com\/([^/]+)\/([^/]+?)\/releases\/?/);
  if (!match) return null;
  return `https://api.github.com/repos/${match[1]}/${match[2]}/releases`;
}

async function fetchReleases(): Promise<GitHubRelease[]> {
  const apiUrl = apiUrlFromReleasesUrl(LATEST_RELEASES_URL);
  if (!apiUrl) return [];
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(apiUrl, {
      headers: { Accept: "application/vnd.github+json" },
      signal: controller.signal,
      // Releases change whenever a new tag is pushed; never cache this page long.
      cache: "no-store",
    });
    if (!response.ok) return [];
    return (await response.json()) as GitHubRelease[];
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function assetSizeLabel(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const mebibytes = bytes / (1024 * 1024);
  return mebibytes < 1
    ? `${(bytes / 1024).toFixed(1)} KB`
    : `${mebibytes.toFixed(1)} MB`;
}

function platformAssets(release: GitHubRelease): PlatformRelease[] {
  const seen = new Set<string>();
  const results: PlatformRelease[] = [];
  for (const platform of Object.values(PLATFORMS)) {
    const asset = release.assets.find((asset) =>
      platform.patterns.some((pattern) => pattern.test(asset.name)),
    );
    if (!asset || seen.has(asset.name)) continue;
    seen.add(asset.name);
    results.push({
      label: platform.label,
      url: asset.browser_download_url,
      size: asset.size,
    });
  }
  return results;
}

function toView(release: GitHubRelease): ReleaseView {
  return {
    tag: release.tag_name,
    title: release.name ?? release.tag_name,
    publishedAt: release.published_at,
    url: release.html_url,
    prerelease: release.prerelease || release.draft,
    platforms: platformAssets(release),
  };
}

export default async function DownloadPage() {
  const releases = (await fetchReleases())
    .filter((release) => !release.draft)
    .sort(
      (a, b) =>
        new Date(b.published_at).getTime() - new Date(a.published_at).getTime(),
    )
    .map(toView);
  const latest = releases[0];

  return (
    <main className="download-page" aria-label="NoteBooks downloads">
      <header className="download-header">
        <h1>Download NoteBooks</h1>
        <p>
          Notes, made dimensional — on your desktop and in your browser.
        </p>
      </header>

      <section className="download-section" aria-labelledby="desktop-title">
        <h2 id="desktop-title">Desktop app (macOS · Windows · Linux)</h2>
        <p>
          Download the latest NoteBooks Electron installer from GitHub
          Releases. The app auto-checks for updates on startup and can download
          them in the background once you opt in.
        </p>
        {latest ? (
          <>
            <p className="release-note">
              Latest version{" "}
              <a href={latest.url} className="release-tag">
                {latest.tag}
              </a>{" "}
              {latest.prerelease && <span className="prerelease">pre-release</span>}
              , published{" "}
              <time dateTime={latest.publishedAt}>
                {new Date(latest.publishedAt).toLocaleDateString(undefined, {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </time>
              .
            </p>
            <div className="platform-group" aria-label="Desktop platforms">
              {latest.platforms.map((platform) => (
                <a
                  key={platform.label}
                  href={platform.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="download-button platform-button"
                >
                  {platform.label}&nbsp;({assetSizeLabel(platform.size)})
                </a>
              ))}
              <a
                href={latest.url}
                target="_blank"
                rel="noopener noreferrer"
                className="download-button release-button"
              >
                View all assets on GitHub Releases
              </a>
            </div>
            {releases.length > 1 && (
              <div className="release-list">
                <h3>Earlier releases</h3>
                <ul>
                  {releases.slice(1).map((release) => (
                    <li key={release.tag} className="release-row">
                      <span className="release-tag">{release.tag}</span>{" "}
                      {release.prerelease && (
                        <span className="prerelease">pre-release</span>
                      )}
                      {"— published "}
                      <time dateTime={release.publishedAt}>
                        {new Date(release.publishedAt).toLocaleDateString(
                          undefined,
                          { year: "numeric", month: "short", day: "numeric" },
                        )}
                      </time>
                      {release.platforms.length > 0 && (
                        <>
                          {": "}
                          {release.platforms.map((platform) => (
                            <a
                              key={platform.label}
                              href={platform.url}
                              className="platform-button"
                            >
                              {platform.label}
                            </a>
                          ))}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
                <p className="release-note">
                  Pre-releases are not listed here. Release announcements are
                  also streamed to the desktop app through the release webhook
                  and SSE endpoint.
                </p>
              </div>
            )}
          </>
        ) : (
          <a
            href={LATEST_RELEASES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="download-button"
          >
            Download latest desktop app
          </a>
        )}
      </section>

      <section className="download-section" aria-labelledby="mobile-title">
        <h2 id="mobile-title">Mobile &amp; web</h2>
        <p>
          NoteBooks runs in your mobile browser — no install required. Open the
          web client to read and write notes on any device.
        </p>
        <Link href={WEB_APP_URL} className="download-button">
          Open web app
        </Link>
      </section>

      <footer className="download-footer">
        <p>
          Desktop releases are published to{" "}
          <a href={LATEST_RELEASES_URL} target="_blank" rel="noopener noreferrer">
            GitHub Releases
          </a>
          . The latest version is also announced through the app on startup.
        </p>
      </footer>
    </main>
  );
}
