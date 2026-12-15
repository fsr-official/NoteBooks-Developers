import Link from "next/link";
import { notFound } from "next/navigation";
import { getNewsSlugs, getNewsItem, type NewsItem } from "@/app/content/news";

export async function generateStaticParams() {
  const slugs = getNewsSlugs();
  return slugs.map((slug) => ({ slug }));
}

export default async function NewsDetailPage({
  params,
}: Readonly<{
  params: Readonly<{ slug: string }>;
}>) {
  const resolvedParams = await params;
  const item: NewsItem | undefined = getNewsItem(resolvedParams.slug);

  if (!item) {
    notFound();
  }

  return (
    <main className="news-detail-page" aria-label={`News: ${item.title}`}>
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

      <section className="section">
        <div className="container">
          <article className="article">
            <header>
              <div className="news-date">{item.date}</div>
              <h1>{item.title}</h1>
              <div
                className="tags"
                style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}
              >
                {item.tags.map((tag) => (
                  <span key={tag} className="tag">{tag}</span>
                ))}
              </div>
            </header>
            <div className="article-body" dangerouslySetInnerHTML={{ __html: item.body }} />
            <footer style={{ marginTop: 40, paddingTop: 20, borderTop: "1px solid var(--border)" }}>
              <p>
                <Link href="/news" style={{ color: "var(--muted)", textDecoration: "none" }}>
                  ← Back to news
                </Link>
              </p>
            </footer>
          </article>
        </div>
      </section>
    </main>
  );
}
