---
name: build-glossary
description: Build or audit a note chapter glossary (GLOSSARY.md) so it is alphabetical, deduplicated, and every entry references a NOTES section via §, per spec/note-format.md section 5.
---

# NoteBooks skill: build-glossary

Use this skill when creating or maintaining the glossary for a note chapter.

## Read the local references first

1. Read `spec/note-format.md` — section 5 defines glossary binding.
2. Read the chapter's `<CHAPTER-ID>-NOTES.md` to know which sections exist (glossary `§` refs must point at them).
3. Read `validator/README.md` — the validator checks alphabetical order, duplicates, and `§` references.

## Authoring rules

- One entry per term: `**Term**` followed by its definition on the same paragraph or the line(s) after it.
- Terms unique — no duplicates (case-insensitive).
- Terms in alphabetical order (case-insensitive).
- Every definition must reference a NOTES section with `§`, e.g. `— see §7.3.` or `(§3.1)`.
- Terms defined in NOTES should be bound back as `glossaryRef` (MDX) or by term name.

## Validation

```bash
tsx validator/check-note.ts src/AI-NOTES/<CHAPTER-ID>
```

Must exit 0. The validator specifically flags: duplicate entries, out-of-order entries, and entries missing a `§` reference.

## Failure handling

Reorder entries, remove duplicates, or add the missing `§` pointer. Do not invent a `§` reference to a section that does not exist — add the section to NOTES first, or drop the reference.
