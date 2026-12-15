import Link from "next/link";
import { NEWS, type NewsItem } from "@/app/content/news";

export const metadata = {
  title: "News & Release Notes — NoteBooks",
  description: "Release notes, platform updates, and announcements for NoteBooks.",
};

export default function NewsPage() {
  const items = [...NEWS].sort((a, b) => (a.date < b.date ? 1 : -1));

  return (
    <main className="news-page" aria-label="News and release notes">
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
            <a href="/news" aria-current="page">News</a>
            <a href="/download">Download</a>
            <a href="/sponsor">Sponsor Us</a>
          </div>
        </div>
      </nav>

      <section className="section">
        <div className="container">
          <h1 className="section-title">News &amp; Release Notes</h1>
          <p className="section-desc">
            Release notes, platform updates, and announcements for the NoteBooks
            platform — Calculator v2, Local reader, Client, Electron, and
            Backend.
          </p>

          <div className="news-list">
            {items.map((item) => (
              <article key={item.slug} className="news-item">
                <span className="news-date">{item.date}</span>
                <div className="news-content">
                  <h3>
                    <a href={`/news/${item.slug}`}>{item.title}</a>
                  </h3>
                  <p>{item.summary}</p>
                  <div className="tags" style={{ marginTop: 8 }}>
                    {item.tags.map((tag) => (
                      <span key={tag} className="tag">{tag}</span>
                    ))}
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
