export const metadata = {
  title: "Sponsor Us — NoteBooks",
  description: "Help keep NoteBooks open and community-driven. Sponsorship funds engine development, accessibility work, and documentation.",
};

export default function SponsorPage() {
  const tiers = [
    {
      name: "Backer",
      price: "$5",
      period: "/ month",
      description: "Name on the sponsors page and early access to release notes.",
      featured: false,
    },
    {
      name: "Contributor",
      price: "$20",
      period: "/ month",
      description: "Backer benefits plus a public thank-you in release notes.",
      featured: true,
    },
    {
      name: "Sponsor",
      price: "$100",
      period: "/ month",
      description: "Contributor benefits plus logo on README and download page.",
      featured: false,
    },
  ];

  return (
    <main className="sponsor-page" aria-label="Sponsor NoteBooks">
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
            <a href="/sponsor" aria-current="page">Sponsor Us</a>
          </div>
        </div>
      </nav>

      <section className="section">
        <div className="container">
          <div style={{ maxWidth: 720, margin: "0 auto" }}>
            <h1 className="section-title">Sponsor NoteBooks</h1>
            <p className="section-desc">
              NoteBooks is an open platform for dimensional notes — built in
              public, by contributors. Your sponsorship keeps it open and
              community-driven.
            </p>
            <p>
              Funds go toward Rust/WASM math engine development, accessibility
              (WCAG 2.1 AA and beyond), documentation and Desmos DSL reference,
              and CI/release infrastructure.
            </p>
          </div>

          <div className="sponsor-grid">
            {tiers.map((tier) => (
              <div
                key={tier.name}
                className={`sponsor-card ${tier.featured ? "featured" : ""}`}
              >
                <h3>{tier.name}</h3>
                <div className="price">
                  {tier.price}{tier.period}
                </div>
                <p>{tier.description}</p>
                <a
                  href="https://github.com/sponsors/fsr-official"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-outline"
                >
                  Sponsor
                </a>
              </div>
            ))}
          </div>

          <div
            className="container"
            style={{ marginTop: 48, textAlign: "center" }}
          >
            <p>
              Every contribution — code, docs, issue reports, or sponsorship —
              helps NoteBooks stay open and community-owned.
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
