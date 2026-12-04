const developerRepositoryUrl = "https://github.com/fsr-official/NoteBooks-Developers";
const organizationUrl = "https://github.com/fsr-official";

function ProjectIndex() {
  return (
    <aside className="landing-index" aria-label="NoteBooks project index">
      <div className="landing-index-top">
        <span>NoteBooks / project index</span>
        <span className="landing-index-number">NB—01</span>
      </div>
      <div className="landing-index-feature">
        <span className="landing-index-mark" aria-hidden="true">N</span>
        <p>A project in progress</p>
        <h2>Study well.<br />Build thoughtfully.</h2>
      </div>
      <ol className="landing-index-list">
        <li>
          <span className="landing-index-row-number">01</span>
          <div>
            <h3>Reader and notes</h3>
            <p>Tools for working through ideas, one section at a time.</p>
          </div>
        </li>
        <li>
          <span className="landing-index-row-number">02</span>
          <div>
            <h3>Desktop app</h3>
            <p>Public builds and release notes when they are ready.</p>
          </div>
        </li>
        <li>
          <span className="landing-index-row-number">03</span>
          <div>
            <h3>Build log</h3>
            <p>Notes from the parser, backend, and project work.</p>
          </div>
        </li>
      </ol>
      <div className="landing-index-bottom">
        <span>Project desk</span>
        <span>No public Electron releases yet</span>
      </div>
    </aside>
  );
}

export default function Home() {
  return (
    <div className="landing-page">
      <header className="landing-header">
        <a className="landing-wordmark" href="/" aria-label="NoteBooks home">
          <span className="landing-wordmark-glyph" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>NoteBooks</span>
        </a>
        <nav className="landing-nav" aria-label="Main navigation">
          <a href="#project">The project</a>
          <a href="#updates">What’s ahead</a>
          <a href={developerRepositoryUrl} target="_blank" rel="noreferrer">Developer notes</a>
        </nav>
        <a className="landing-reader-link" href={developerRepositoryUrl} target="_blank" rel="noreferrer">
          Browse on GitHub <span aria-hidden="true">↗</span>
        </a>
      </header>

      <main>
        <section className="landing-hero" aria-labelledby="landing-title">
          <div className="landing-hero-copy">
            <p className="landing-kicker"><span aria-hidden="true" />An open learning project</p>
            <h1 id="landing-title">Welcome to<br />NoteBooks.</h1>
            <p className="landing-intro">
              A shared home for the study tools, notes, and people shaping a more thoughtful way to learn.
            </p>
            <div className="landing-actions">
              <a className="landing-button" href="#project">Explore the project</a>
              <a className="landing-text-link" href={developerRepositoryUrl} target="_blank" rel="noreferrer">
                Developer notes <span aria-hidden="true">↗</span>
              </a>
            </div>
            <p className="landing-release-note">The public Electron release shelf is still to come.</p>
          </div>
          <ProjectIndex />
        </section>

        <section className="landing-project" id="project" aria-labelledby="project-title">
          <div className="landing-section-intro">
            <p className="landing-section-label">A place for the work behind the notes</p>
            <h2 id="project-title">More than a reader.<br />A project people can follow.</h2>
            <p>
              NoteBooks brings learning content and the software around it into one evolving project.
              This site is its front door.
            </p>
          </div>
          <div className="landing-stream" id="updates">
            <article className="landing-stream-item">
              <span className="landing-stream-index">01</span>
              <div>
                <h3>Releases</h3>
                <p>
                  A future home for NoteBooks-Electron builds, version notes, and installation guidance.
                  Public distribution is not available yet.
                </p>
              </div>
              <span className="landing-stream-state">Coming later</span>
            </article>
            <article className="landing-stream-item">
              <span className="landing-stream-index">02</span>
              <div>
                <h3>Developer notes</h3>
                <p>
                  Follow decisions and changes across the Markdown parser, reader, backend, and tools.
                </p>
              </div>
              <a className="landing-stream-state landing-stream-link" href={developerRepositoryUrl} target="_blank" rel="noreferrer">
                Read the notes <span aria-hidden="true">↗</span>
              </a>
            </article>
            <article className="landing-stream-item">
              <span className="landing-stream-index">03</span>
              <div>
                <h3>News and contributors</h3>
                <p>
                  Project updates, milestones, and ways for interested developers to find the work.
                </p>
              </div>
              <a className="landing-stream-state landing-stream-link" href={organizationUrl} target="_blank" rel="noreferrer">
                Find us on GitHub <span aria-hidden="true">↗</span>
              </a>
            </article>
          </div>
        </section>

        <section className="landing-next" aria-labelledby="next-title">
          <div>
            <p className="landing-section-label">A possible next chapter</p>
            <h2 id="next-title">Accounts and API keys may come later.</h2>
          </div>
          <p>
            This is a front-end project page. It does not offer account sign-up, account management,
            or API keys today.
          </p>
        </section>

        <section className="landing-invitation" aria-labelledby="invitation-title">
          <div>
            <p className="landing-section-label">Interested in the work?</p>
            <h2 id="invitation-title">There’s room to build this together.</h2>
          </div>
          <a href={organizationUrl} target="_blank" rel="noreferrer">
            Explore the GitHub projects <span aria-hidden="true">↗</span>
          </a>
        </section>
      </main>

      <footer className="landing-footer">
        <a className="landing-footer-brand" href="/">NoteBooks</a>
        <span>Learning tools, built in the open.</span>
        <a href={developerRepositoryUrl} target="_blank" rel="noreferrer">Developer notes</a>
      </footer>
    </div>
  );
}
