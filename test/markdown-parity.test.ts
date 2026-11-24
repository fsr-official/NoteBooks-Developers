import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseFragment, type DefaultTreeAdapterMap } from "parse5";
import { renderMarkdownDocument } from "../utils/markdown-renderer.js";

type HtmlNode = DefaultTreeAdapterMap["node"];
type HtmlElement = DefaultTreeAdapterMap["element"];

const source = readFileSync(new URL("./fixtures/markdown-parity.md", import.meta.url), "utf8");

function isElement(node: HtmlNode): node is HtmlElement {
  return "tagName" in node;
}

function children(node: HtmlNode): HtmlNode[] {
  return "childNodes" in node ? node.childNodes : [];
}

function textContent(node: HtmlNode): string {
  if ("value" in node) return node.value;
  if (isElement(node)) {
    const classes = node.attrs.find((attribute) => attribute.name === "class")?.value.split(/\s+/) ?? [];
    if (classes.includes("callout-icon") || classes.includes("katex-mathml")) return "";
  }
  return children(node).map(textContent).join(" ");
}

function elements(node: HtmlNode, tagName: string): HtmlElement[] {
  const matchingNode = isElement(node) && node.tagName === tagName ? [node] : [];
  return matchingNode.concat(children(node).flatMap((child) => elements(child, tagName)));
}

function classNames(element: HtmlElement): string[] {
  return element.attrs.find((attribute) => attribute.name === "class")?.value.split(/\s+/) ?? [];
}

describe("Framework Markdown renderer parity", () => {
  it("matches normalized content from the Physics 06 note and shared syntax", () => {
    const html = renderMarkdownDocument(source).html;
    const normalizedText = textContent(parseFragment(html)).replace(/\s+/g, " ").trim();

    expect(normalizedText).toBe(
      "Physics Notes SECTION 1 — Basics 1.1 Motion Use the turning effect and highlight with F = ma . [1] "
      + "Definition A rigid body is a body with a perfectly definite and unchanging shape. "
      + "The distances between all pairs of particles remain constant, regardless of the forces acting. "
      + "No real body is truly rigid; deformations exist but are often negligible (e.g., a steel beam, a flywheel, "
      + "a wheel of a vehicle). Type Description Example Pure Translation All particles have the same velocity "
      + "at every instant Block sliding down inclined plane Pure Rotation Body rotates about a fixed axis; particles "
      + "move in circles Ceiling fan, Potter’s wheel Rolling Motion Translation + Rotation combined Cylinder rolling "
      + "down an incline Key Principle In pure translation , every particle has the same velocity. In pure rotation "
      + "about a fixed axis, every particle has the same angular velocity ω. checked task open task const value = 1; "
      + "External Newton law. ↩︎",
    );
    expect(html).toContain('href="#Torque"');
    expect(html).toContain('data-callout="note"');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("<table>");
    expect(html).toContain('class="language-js"');
    expect(html).toContain("https://example.test");
    expect(html).toContain("class=\"katex\"");
  });

  it("preserves math pipes, code-span pipes, adjacent math, and ordinary table cells", () => {
    const markdown = [
      "| Code | Math | Plain text |",
      "| --- | --- | --- |",
      "| `a \\| b` | $x | y$ $z$ | unchanged |",
    ].join("\n");
    const html = renderMarkdownDocument(markdown).html;
    const fragment = parseFragment(html);
    const tables = elements(fragment, "table");
    const rows = elements(tables[0], "tr");
    const headerCells = elements(rows[0], "th");
    const codeCell = elements(rows[1], "td")[0];
    const dataCells = elements(rows[1], "td");

    expect(tables).toHaveLength(1);
    expect(headerCells).toHaveLength(3);
    expect(dataCells).toHaveLength(3);
    expect(elements(codeCell, "code")).toHaveLength(1);
    expect(textContent(codeCell)).toContain("a | b");
    expect(elements(dataCells[1], "span").filter((element) => classNames(element).includes("katex"))).toHaveLength(2);
    expect(elements(fragment, "span").some((element) => classNames(element).includes("katex-error"))).toBe(false);
    expect(textContent(dataCells[2])).toBe("unchanged");
  });

  it("renders inline math in callout titles without changing plain callout titles", () => {
    const markdown = [
      "> [!note] Result $x + y$",
      "> Body text remains.",
      "",
      "> [!tip] Plain title",
      "> Another body.",
    ].join("\n");
    const html = renderMarkdownDocument(markdown).html;
    const fragment = parseFragment(html);
    const titles = elements(fragment, "span").filter((element) => classNames(element).includes("callout-title-text"));

    expect(titles).toHaveLength(2);
    expect(elements(titles[0], "span").some((element) => classNames(element).includes("katex"))).toBe(true);
    const titleText = textContent(titles[0]).replace(/\s+/g, " ").trim();
    expect(titleText).toContain("Result");
    expect(titleText).toContain("x + y");
    expect(textContent(titles[1])).toBe("Plain title");
    expect(elements(titles[1], "span").some((element) => classNames(element).includes("katex"))).toBe(false);
    expect(html).toContain('data-callout="note"');
    expect(html).toContain('data-callout="tip"');
  });

  it("preserves display-math delimiters for double-dollar math in table cells", () => {
    const markdown = [
      "| Formula | Ordinary cell |",
      "| --- | --- |",
      "| $$\\frac{a}{b}$$ | unchanged |",
    ].join("\n");
    const html = renderMarkdownDocument(markdown).html;
    const fragment = parseFragment(html);
    const rows = elements(elements(fragment, "table")[0], "tr");
    const cells = elements(rows[1], "td");

    expect(cells).toHaveLength(2);
    expect(elements(cells[0], "span").some((element) => classNames(element).includes("katex-display"))).toBe(true);
    expect(elements(cells[1], "span").some((element) => classNames(element).includes("katex"))).toBe(false);
    expect(textContent(cells[1])).toBe("unchanged");
  });

  it("normalizes residual nested and whitespace-padded math delimiters", () => {
    const markdown = [
      "Inline nested: \\(x + $y$\\)",
      "",
      "Bracket nested: \\[x + $m$\\]",
      "",
      "Display nested: $$x + $m$$",
      "",
      "Padded equals: $= $",
    ].join("\n");
    const html = renderMarkdownDocument(markdown).html;
    const fragment = parseFragment(html);

    expect(elements(fragment, "span").filter((element) => classNames(element).includes("katex"))).toHaveLength(4);
    expect(elements(fragment, "span").some((element) => classNames(element).includes("katex-error"))).toBe(false);
  });

  it("does not normalize math-looking text inside inline or fenced code", () => {
    const markdown = [
      "`\\(x + $m$\\) $= $`",
      "",
      "```tex",
      "\\(x + $m$\\)",
      "\\[x + $m$\\]",
      "$$x + $m$$",
      "$= $",
      "```",
    ].join("\n");
    const html = renderMarkdownDocument(markdown).html;
    const fragment = parseFragment(html);
    const codeElements = elements(fragment, "code");

    expect(codeElements).toHaveLength(2);
    expect(textContent(codeElements[0])).toContain("\\(x + $m$\\)");
    expect(textContent(codeElements[0])).toContain("$= $");
    expect(textContent(codeElements[1])).toContain("$$x + $m$$");
    expect(elements(fragment, "span").some((element) => classNames(element).includes("katex"))).toBe(false);
  });

  it("renders the Commerce MATHEMATICS02 blockquote display case as display math", () => {
    const markdown = [
      "> **Quick Reference (2.2):**",
      "> \\[",
      "> \\boxed{n(A \\times B) = n(A)\\cdot n(B), \\qquad A \\times B \\neq B \\times A \\text{ in general}}",
      "> \\]",
    ].join("\n");
    const html = renderMarkdownDocument(markdown).html;
    const fragment = parseFragment(html);
    const displayMath = elements(fragment, "span").filter((element) =>
      classNames(element).includes("katex-display"));

    expect(elements(fragment, "blockquote")).toHaveLength(1);
    expect(displayMath).toHaveLength(1);
    expect(elements(fragment, "span").some((element) => classNames(element).includes("katex-error"))).toBe(false);
    expect(html).not.toContain("\\[");
    expect(html).not.toContain("\\]");
  });
});
