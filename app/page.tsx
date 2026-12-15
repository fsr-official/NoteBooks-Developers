import Link from "next/link";
import { NEWS, type NewsItem } from "@/app/content/news";

export default function Home() {
  const featured = NEWS.filter((item) => item.featured);
  const recent = NEWS.slice(0, 3);

  return (
    <main className="home-page" aria-label="NoteBooks home">
      <nav className="nav" aria-label="Main navigation">
        <div className="nav-inner">
          <a href="/" className="brand">
            <span className="brand-mark">
              <i />
              <i />
              <i />
            </span>
            <span>NoteBooks</span>
          </a>
          <div className="nav-links">
            <a href="/news">News</a>
            <a href="/download">Download</a>
            <a href="/sponsor">Sponsor Us</a>
          </div>
        </div>
      </nav>

      <section className="hero">
        <h1>Notes, made dimensional.</h1>
        <p>
          NoteBooks is an open platform for writing, calculating, and publishing
          dimensional study notes. Rust/WASM math engine, Desmos DSL,
          matplotlib-style statistical plots, and 3D — in one calculator.
        </p>
        <div className="hero-actions">
          <a href="/news" className="btn btn-primary">
            Read release notes
          </a>
          <a href="/download" className="btn btn-outline">
            Download desktop app
          </a>
        </div>
      </section>

      <section className="section">
        <div className="container">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16, flexWrap: "wrap" }}>
            <div>
              <h2 className="section-title">Latest news</h2>
              <p className="section-desc">Release notes, platform updates, and announcements.</p>
            </div>
            <a href="/news" className="btn btn-outline">All news →</a>
          </div>
          <div className="card-grid">
            {recent.map((item) => (
              <article key={item.slug} className="card">
                <div className="card-meta">{item.date}</div>
                <h3>
                  <a href={`/news/${item.slug}`}>{item.title}</a>
                </h3>
                <p>{item.summary}</p>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {item.tags.map((tag) => (
                    <span key={tag} className="tag">
                      {tag}
                    </span>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {featured.length > 0 && (
        <section className="section">
          <div className="container">
            <h2 className="section-title">Featured</h2>
            <div className="card-grid">
              {featured.map((item) => (
                <article key={item.slug} className="card">
                  <div className="card-meta">{item.date}</div>
                  <h3>
                    <a href={`/news/${item.slug}`}>{item.title}</a>
                  </h3>
                  <p>{item.summary}</p>
                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
                    {item.tags.map((tag) => (
                      <span key={tag} className="tag">{tag}</span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section">
        <div className="container" style={{ textAlign: "center" }}>
          <h2 className="section-title">Get NoteBooks</h2>
          <p className="section-desc">
            Desktop app for macOS, Windows, and Linux — or run it in your
            browser.
          </p>
          <a href="/download" className="btn btn-primary" style={{ fontSize: 16, padding: "12px 28px" }}>
            Download →
          </a>
        </div>
      </section>
    </main>
  );
}
