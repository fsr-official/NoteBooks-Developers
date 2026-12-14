# NoteBooks Note Format — v2.7

Single source of truth for what the NoteBooks renderer accepts in a note chapter.
Used by the [validator](./validator), by [AI-Skills](./skills), and by NoteBooks-Electron
before loading local or remote notes.

## 1. Triad structure

A chapter is a folder containing exactly three files, the "triad":

| Role | File | Meaning |
|------|------|---------|
| NOTES | `<id>-NOTES.md` | Full study notes: sections, worked examples, callouts, interactive blocks |
| CNOTES | `<id>-CNOTES.md` | Concise concept notes, one section per NOTES section |
| GLOSSARY | `<id>-GLOSSARY.md` | Alphabetical glossary of defined terms with `§` pointers back into NOTES |

`<id>` is the chapter id, e.g. `PHYSICS05-WORK_ENERGY_AND_POWER`. The folder name must equal `<id>`.

File names must match `^<id>-(NOTES\|CNOTES\|GLOSSARY)\.(md\|mdx)$`. All three roles must be present for a complete triad. A triad is either all `.md` or all `.mdx`; migrated chapters use `.mdx`.

## 2. Section structure

NOTES and CNOTES are organized into numbered sections:

- Top-level: `## SECTION N — Title` (optionally followed by ⭐ ratings)
- Subsections: `### N.N Subsection` / `#### N.N.N Subsection`

Section IDs match `^\d+(?:\.\d+)+$` (e.g. `1.1`, `1.2.3`) and are unique within NOTES.

## 3. Callouts

Blockquote callouts use the form:

```markdown
> [!type] body
```

Allowed types: `example`, `important`, `note`, `tip`, `warning`. Any other type is invalid.

Equivalently in MDX: `<Callout type="example|important|note|tip|warning">`.

## 4. Stars (exam priority)

NOTES top-level sections may carry a ⭐ rating to mark exam priority:

```markdown
## SECTION 3 — WORK ⭐⭐⭐
```

Ratings are read from NOTES and surfaced by the reader; they are not repeated per glossary entry.

## 5. Glossary binding

`<id>-GLOSSARY.md` contains one entry per term. Each entry is a paragraph whose first inline is `**Term**`, followed by the definition.

Rules:

- Terms are unique — no duplicate entries.
- Terms are in alphabetical order (case-insensitive).
- Every definition references a NOTES section with a `§` pointer, e.g. `— see §7.3.` or `(§3.1)`.
- Glossary terms may be bound from NOTES as `glossaryRef` (MDX) or by term name.

## 6. MDX components

When a file is `.mdx`, only these components are allowed:

- `<Callout type="example\|important\|note\|tip\|warning">` — required prop: `type`
- `<Example id from concepts title question answer>` — required: `id`, `from`, `concepts`, `title`
- `<Diagram id kind="mermaid\|tikz" title?>` — required: `id`, `kind`
- `<Desmos id kind="2d\|3d" data>` — required: `id`, `kind`, `data`

Import/export statements and raw JavaScript expressions are not allowed in the data tree.

## 7. Escaping

A `<` immediately followed by a letter, `/` or `!` could start an HTML/JSX tag and breaks the Markdown/MDX parser — escape it as `&lt;` or wrap it in inline math `$...$`.

Literal `<` followed by a space, digit or punctuation (e.g. `0 < e < 1`, `x < 0`) is plain text and needs no escaping. `&` is treated as literal text by the parser; escape it only when you intend an entity (`&amp;`, `&lt;`, …).

## 8. Acceptance

A note chapter is valid when:

- the triad is complete and correctly named,
- all callout types are known,
- section IDs are well-formed and unique,
- the glossary is alphabetical, deduplicated, and every entry references a NOTES section via `§`,
- no unescaped `<` that could start a tag appears in text,
- any MDX components use only allowed names and required props.

See `/skills` for per-task guidance and `/examples` for known-good notes.
