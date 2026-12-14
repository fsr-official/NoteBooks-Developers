---
name: generate-notes
description: Generate a complete NoteBooks note chapter (NOTES + CNOTES + GLOSSARY triad) that conforms to spec/note-format.md.
---

# NoteBooks skill: generate-notes

Use this skill when creating a new note chapter from scratch (for example a new physics chapter or any study note intended for the NoteBooks reader).

## Read the local references first

1. Read `spec/note-format.md` — it is the single source of truth for what the renderer accepts.
2. Read an existing pilot chapter under `src/AI-NOTES/` (e.g. `PHYSICS05-WORK_ENERGY_AND_POWER/`) to see the triad in practice.
3. Read `validator/README.md` to know what the validator checks.

## Authoring rules

- Create a folder `src/AI-NOTES/<CHAPTER-ID>/` where `<CHAPTER-ID>` is a stable, unique slug (e.g. `PHYSICS07-GRAVITATION`).
- Add exactly three files:
  - `<CHAPTER-ID>-NOTES.md` — full study notes, numbered sections (`## SECTION N — Title ⭐…`), worked examples, callouts.
  - `<CHAPTER-ID>-CNOTES.md` — concise concept notes, one section per NOTES section.
  - `<CHAPTER-ID>-GLOSSARY.md` — alphabetical glossary; each entry `**Term** definition — see §N.N`.
- Callouts only: `[!example]`, `[!important]`, `[!note]`, `[!tip]`, `[!warning]`.
- Literal `<` and `&` must be escaped (`&lt;`, `&amp;`) or wrapped in `$...$` math.
- Section IDs must be well-formed (`1.1`, `1.2.3`) and unique within NOTES.
- Every glossary definition must reference a NOTES section with `§`.

## Validation

Run the validator on the new chapter before committing:

```bash
tsx validator/check-note.ts src/AI-NOTES/<CHAPTER-ID>
```

It must exit 0. Do not commit a chapter the validator rejects.

## Failure handling

If the validator reports an error, fix the source file and re-run. Never suppress or work around a validator diagnostic. If a construct is not supported by `spec/note-format.md`, either use a supported construct or propose a spec change first.
