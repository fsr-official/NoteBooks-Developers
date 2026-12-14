#!/usr/bin/env tsx
/**
 * NoteBooks note-format validator (v2.7, Phase J).
 *
 * Checks a note chapter triad against `spec/note-format.md`.
 * Used on AI output, in CI, and by Electron before loading local or remote notes.
 *
 * Usage:
 *   tsx validator/check-note.ts <chapter-directory>    # validates every triad in the dir
 *   tsx validator/check-note.ts <single-note-file>      # validates one note file
 *
 * Exit code 0 = valid, 1 = invalid. Diagnostics print as `file:line: reason`.
 */

import { readFile, readdir, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import type { Root, Parent } from "mdast";

type Diagnostic = { file: string; line: number; reason: string };
const diagnostics: Diagnostic[] = [];

const CALLOUT_TYPES = new Set(["example", "important", "note", "tip", "warning"]);
const SUBSECTION_ID = /^\d+(?:\.\d+)+$/;          // 1.1, 1.2.3
const TOP_SECTION_ID = /^(?:SECTION\s+|§\s*)(\d+)\b/i;
const TRIAD_RE = /^(.+)-(NOTES|CNOTES|GLOSSARY)\.(md|mdx)$/i;
const GLOSSARY_TERM_RE = /^\*\*(.+?)\*\*\s*(.*)$/;
const SECTION_REF_RE = /§\s*\d/;

function push(file: string, line: number, reason: string): void {
  diagnostics.push({ file, line, reason });
}

function textOf(node: unknown): string {
  if (typeof node === "string") return node;
  if (node && typeof node === "object" && "children" in node) {
    return (node as { children: unknown[] }).children.map(textOf).join("");
  }
  return "";
}

function lineOf(node: unknown): number {
  if (node && typeof node === "object" && "position" in node) {
    const p = (node as { position?: { start?: { line?: number } } }).position;
    if (p?.start?.line) return p.start.line;
  }
  return 1;
}

function parseTree(source: string): Root {
  return unified().use(remarkParse).use(remarkGfm).parse(source) as Root;
}

function walk(node: unknown, visit: (n: unknown) => void): void {
  visit(node);
  if (node && typeof node === "object" && "children" in node) {
    for (const child of (node as Parent).children) walk(child, visit);
  }
}

/**
 * Flag unescaped `<` / `&` in raw text. Math spans ($...$), entities (&...;),
 * tags (<...>), comments (<!--...-->) and inline code (`...`) are removed first
 * because they are legitimate contexts for those characters.
 */
function checkEscaping(file: string, source: string): void {
  let cleaned = source
    .replace(/```[\s\S]*?```/g, "")   // fenced code blocks (mermaid, tikz, ...) — literal text
    .replace(/\$\$[\s\S]*?\$\$/g, "") // display math $$...$$
    .replace(/\$[^\$\n]*\$/g, "")     // inline math $...$ (never crosses a newline)
    .replace(/<!--[\s\S]*?-->/g, "")  // comments
    .replace(/`[^`]*`/g, "")          // inline code
    .replace(/&[a-zA-Z]+;|&#\d+;|&#x[0-9a-fA-F]+;/g, "") // entities
    .replace(/<[^>]*>/g, "");          // complete HTML/MDX tags
  const lines = cleaned.split("\n");
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    // A `<` immediately followed by a letter, `/` or `!` could start an HTML/JSX
    // tag and breaks the Markdown/MDX parser. Literal `<` followed by a space,
    // digit or punctuation (e.g. `0 < e < 1`, `x < 0`) is plain text — fine.
    if (/<(?=[a-zA-Z\/!])/.test(line)) {
      push(file, i + 1, "unescaped '<' that could start a tag must be written as &lt; or wrapped in $...$");
    }
  }
}

function checkHeadings(file: string, tree: Root): Set<string> {
  const sectionIds = new Set<string>();
  walk(tree, (node) => {
    if (typeof node !== "object" || node === null || !(node as { type?: string }).type) return;
    const n = node as { type: string; children?: unknown[]; depth?: number };
    if (n.type !== "heading") return;
    const text = textOf(n).trim();
    const top = text.match(TOP_SECTION_ID);
    const sub = text.match(SUBSECTION_ID);
    const id = top ? top[1] : sub?.[0];
    if (!id) return;
    const line = lineOf(n);
    if (top) {
      sectionIds.add(id);
      return;
    }
    if (!SUBSECTION_ID.test(id)) {
      push(file, line, `malformed section ID "${id}"`);
      return;
    }
    if (sectionIds.has(id)) {
      push(file, line, `duplicate section ID "${id}"`);
    } else {
      sectionIds.add(id);
    }
  });
  return sectionIds;
}

function checkCallouts(file: string, tree: Root): void {
  walk(tree, (node) => {
    if (typeof node !== "object" || node === null) return;
    const n = node as { type: string; children?: unknown[] };
    if (n.type !== "blockquote") return;
    const text = textOf(n).trim();
    const marker = text.match(/^\[!([a-z][a-z0-9_-]*)\]/i);
    if (!marker) return;
    const type = marker[1].toLowerCase();
    if (!CALLOUT_TYPES.has(type)) {
      push(file, lineOf(n), `unknown callout type "${type}"`);
    }
  });
}

function checkGlossary(file: string, tree: Root): { terms: string[]; hasSectionRef: boolean } {
  const terms: string[] = [];
  let hasSectionRef = false;
  walk(tree, (node) => {
    if (typeof node !== "object" || node === null) return;
    const n = node as { type: string; children?: unknown[] };
    if (n.type !== "paragraph") return;
    const first = n.children?.[0];
    if (!first || typeof first !== "object" || !(first as { type?: string }).type) return;
    if ((first as { type: string }).type !== "strong") return;
    const term = textOf(first).trim();
    const rest = (n.children?.slice(1) ?? []).map(textOf).join("");
    const def = textOf(n);
    const m = def.match(GLOSSARY_TERM_RE);
    const definition = m ? m[2] : "";
    if (!term) return;
    const normalized = term.toLocaleLowerCase("en").replace(/\s+/g, " ");
    if (terms.includes(normalized)) {
      push(file, lineOf(n), `duplicate glossary entry "${term}"`);
    }
    terms.push(normalized);
    if (!SECTION_REF_RE.test(definition)) {
      push(file, lineOf(n), `glossary entry "${term}" must reference a NOTES section with §`);
    } else {
      hasSectionRef = true;
    }
  });
  // alphabetical order
  const sorted = [...terms].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  for (let i = 0; i < terms.length; i += 1) {
    if (terms[i] !== sorted[i]) {
      push(file, lineOfTree(tree, terms[i]), `glossary entry is out of alphabetical order`);
      break;
    }
  }
  return { terms, hasSectionRef };
}

function lineOfTree(tree: Root, term: string): number {
  let found = 1;
  walk(tree, (node) => {
    if (typeof node !== "object" || node === null) return;
    const n = node as { type: string; children?: unknown[]; position?: { start?: { line?: number } } };
    if (n.type !== "paragraph") return;
    const first = n.children?.[0];
    if (!first || typeof first !== "object" || !(first as { type?: string }).type) return;
    if ((first as { type: string }).type !== "strong") return;
    if (textOf(first).trim().toLocaleLowerCase("en").replace(/\s+/g, " ") === term) {
      if (n.position?.start?.line) found = n.position.start.line;
    }
  });
  return found;
}

async function validateFile(filePath: string, rel: string): Promise<void> {
  const source = await readFile(filePath, "utf8");
  const tree = parseTree(source);
  checkHeadings(rel, tree);
  checkCallouts(rel, tree);
  checkEscaping(rel, source);
  const base = path.basename(filePath);
  if (/^-GLOSSARY\.(md|mdx)$/i.test(base)) checkGlossary(rel, tree);
}

async function validateChapter(dir: string): Promise<void> {
  const entries = await readdir(dir, { withFileTypes: true });
  const triads = new Map<string, { NOTES?: string; CNOTES?: string; GLOSSARY?: string }>();
  for (const entry of entries) {
    if (entry.isDirectory()) continue;
    const m = entry.name.match(TRIAD_RE);
    if (!m) continue;
    const [, id, role, ext] = m;
    let t = triads.get(id);
    if (!t) { t = {}; triads.set(id, t); }
    (t as any)[role.toUpperCase()] = entry.name;
    // naming rule: folder name must equal id
    if (id !== path.basename(dir)) {
      push(path.join(dir, entry.name), 1, `chapter id "${id}" must match folder name "${path.basename(dir)}"`);
    }
  }
  const allSectionIds = new Set<string>();
  for (const [id, t] of triads) {
    const missing = ["NOTES", "CNOTES", "GLOSSARY"].filter((role) => !(t as any)[role]);
    if (missing.length) {
      push(path.join(dir, `${id}-(NOTES|CNOTES|GLOSSARY)`), 1, `triad "${id}" is missing: ${missing.join(", ")}`);
      continue;
    }
    const notesFile = path.join(dir, (t as any).NOTES as string);
    const source = await readFile(notesFile, "utf8");
    const tree = parseTree(source);
    const ids = checkHeadings(path.basename(notesFile), tree);
    for (const id2 of ids) allSectionIds.add(id2);
    await validateFile(notesFile, path.basename(notesFile));
    await validateFile(path.join(dir, (t as any).CNOTES as string), path.basename((t as any).CNOTES as string));
    await validateFile(path.join(dir, (t as any).GLOSSARY as string), path.basename((t as any).GLOSSARY as string));
  }
  // glossary § references must point at real NOTES sections
  for (const [id, t] of triads) {
    const g = (t as any).GLOSSARY;
    if (!g) continue;
    const source = await readFile(path.join(dir, g), "utf8");
    const tree = parseTree(source);
    walk(tree, (node) => {
      if (typeof node !== "object" || node === null) return;
      const n = node as { type: string; children?: unknown[] };
      if (n.type !== "paragraph") return;
      const first = n.children?.[0];
      if (!first || typeof first !== "object" || (first as { type?: string }).type !== "strong") return;
      const def = textOf(n);
      for (const ref of def.match(/§\s*(\d+(?:\.\d+)*)/g) ?? []) {
        const num = ref.replace(/§\s*/, "");
        if (!allSectionIds.has(num)) {
          push(path.join(dir, g), lineOf(n), `glossary references unknown NOTES section ${num}`);
        }
      }
    });
  }
}

async function main(): Promise<void> {
  const target = process.argv[2];
  if (!target) {
    console.error('Usage: tsx validator/check-note.ts <chapter-directory | note-file>');
    process.exitCode = 2;
    return;
  }
  const targetPath = path.resolve(target);
  let st;
  try { st = await stat(targetPath); } catch { console.error(`not found: ${target}`); process.exitCode = 1; return; }

  if (st.isDirectory()) await validateChapter(targetPath);
  else await validateFile(targetPath, path.basename(targetPath));

  for (const d of diagnostics) console.error(`${d.file}:${d.line}: ${d.reason}`);
  if (diagnostics.length > 0) {
    console.error(`Validation failed with ${diagnostics.length} error(s).`);
    process.exitCode = 1;
  } else {
    console.info("Validation passed: no errors.");
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  await main();
}
