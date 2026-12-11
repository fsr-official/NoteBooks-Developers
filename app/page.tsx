import FutureArchiveSceneLoader from "./components/future-archive-scene-loader";

export default function Home() {
  return (
    <main className="future-landing" aria-label="NoteBooks introduction">
      <FutureArchiveSceneLoader />

      <div className="future-interface">
        <header className="future-header">
          <div className="future-brand">
          <span className="future-brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>NoteBooks</span>
          </div>
          <span className="future-edition">LAYER STUDY / 01</span>
        </header>

        <section className="future-copy" aria-labelledby="future-title">
          <p className="future-kicker">Notes, made dimensional</p>
          <h1 id="future-title">Beyond the page.</h1>
          <div className="future-sheet-labels" aria-hidden="true">
            <span className="sheet-label sheet-label--structure">STRUCTURE</span>
            <span className="sheet-label sheet-label--equation">EQUATION</span>
            <span className="sheet-label sheet-label--figure">FIGURE</span>
            <span className="sheet-label sheet-label--body">BODY TEXT</span>
          </div>
        </section>

        <div className="future-scroll-cue" aria-hidden="true">
          <span className="future-scroll-line" />
          <span>Scroll to separate the layers</span>
        </div>
      </div>
    </main>
  );
}
