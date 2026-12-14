import Link from "next/link";

/**
 * Download landing page for NoteBooks.
 *
 * Desktop users download the Electron installer from GitHub Releases.
 * Mobile users open the NoteBooks web client in a browser (Electron is
 * desktop-only; there is no native mobile build in scope).
 *
 * Configure the release URL via NEXT_PUBLIC_NOTEBOOKS_GITHUB_RELEASES_URL and
 * the web app URL via NEXT_PUBLIC_NOTEBOOKS_WEB_APP_URL.
 */
export default function DownloadPage() {
  const releasesUrl =
    process.env.NEXT_PUBLIC_NOTEBOOKS_GITHUB_RELEASES_URL ??
    "https://github.com/NoteBooks-Project/NoteBooks-Electron/releases/latest";
  const webAppUrl =
    process.env.NEXT_PUBLIC_NOTEBOOKS_WEB_APP_URL ?? "/";

  return (
    <main className="download-page" aria-label="NoteBooks downloads">
      <header className="download-header">
        <h1>Download NoteBooks</h1>
        <p>Notes, made dimensional — on your desktop and in your browser.</p>
      </header>

      <section className="download-section" aria-labelledby="desktop-title">
        <h2 id="desktop-title">Desktop app (macOS · Windows · Linux)</h2>
        <p>
          Download the latest NoteBooks Electron installer from GitHub
          Releases. The app auto-checks for updates on startup and can download
          them in the background once you opt in.
        </p>
        <a
          href={releasesUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="download-button"
        >
          Download latest desktop app
        </a>
      </section>

      <section className="download-section" aria-labelledby="mobile-title">
        <h2 id="mobile-title">Mobile &amp; web</h2>
        <p>
          NoteBooks runs in your mobile browser — no install required. Open the
          web client to read and write notes on any device.
        </p>
        <Link href={webAppUrl} className="download-button">
          Open web app
        </Link>
      </section>

      <footer className="download-footer">
        <p>
          Desktop releases are published to{" "}
          <a href={releasesUrl} target="_blank" rel="noopener noreferrer">
            GitHub Releases
          </a>
          . The latest version is also announced through the app on startup.
        </p>
      </footer>
    </main>
  );
}
