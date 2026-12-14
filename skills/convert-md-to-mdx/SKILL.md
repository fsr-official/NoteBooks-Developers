---
name: convert-md-to-mdx
description: Convert a .md note chapter triad to .mdx so MDX components (Callout, Example, Diagram, Desmos) can be used, conforming to spec/note-format.md.
---

# NoteBooks skill: convert-md-to-mdx

Use this skill when migrating a note chapter from `.md` to `.mdx` so it can use MDX components.

## Read the local references first

1. Read `spec/note-format.md` — section 6 lists the allowed MDX components and their required props.
2. Read `validator/README.md` — the validator checks MDX component names and props.
3. Inspect `src/research-and-development/schema/chapter.ts` for the authoritative `COMPONENT_PROP_SCHEMAS`.

## Authoring rules

- Rename `<CHAPTER-ID>-NOTES.md` → `.mdx`, and likewise for CNOTES and GLOSSARY (all three together — a triad must not mix `.md` and `.mdx`).
- Keep the folder name equal to `<CHAPTER-ID>`.
- Replace blockquote callouts `[!type]` with `<Callout type="type">` only where a component is needed; plain blockquotes remain valid.
- Allowed MDX components: `Callout`, `Example`, `Diagram`, `Desmos`. Required props per `spec/note-format.md` section 6.
- No `import`/`export` statements and no raw JavaScript expressions in the data tree.
- Keep section IDs well-formed and unique; keep glossary alphabetical with `§` references.

## Validation

```bash
tsx validator/check-note.ts src/AI-NOTES/<CHAPTER-ID>
```

Must exit 0 before committing.

## Failure handling

If an unknown component or missing required prop is reported, either switch to a supported component/prop or add the construct to `spec/note-format.md` first. Never invent components.
