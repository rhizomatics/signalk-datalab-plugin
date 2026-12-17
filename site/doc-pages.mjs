// How a Markdown file in the repo's docs/ folder becomes a site page: its id, URL and title. Shared by the
// content loader (src/content.config.ts) and the Markdown plugin (doc-links.mjs).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { slug } from "github-slugger";

export const REPO = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
export const DOCS = path.join(REPO, "docs");

const MARKDOWN = /\.mdx?$/;
export const isMarkdown = (file) => MARKDOWN.test(file);

// Ids as Starlight's docsLoader would give them: help/faqs.md -> help/faqs, help/index.md -> help,
// index.mdx -> index
export const pageId = (rel) =>
  rel
    .replace(MARKDOWN, "")
    .split("/")
    .map((s) => slug(s))
    .join("/")
    .replace(/\/index$/, "");

export const pageUrl = (rel) => {
  const id = pageId(rel);
  return id === "index" ? "/" : `/${id}/`;
};

// Starlight requires a title; docs/ pages mostly have none in frontmatter, only a `# Heading`. Take the
// frontmatter title, else that heading, else the file (or, for index.md, folder) name.
export function titleOf(file) {
  const text = fs.readFileSync(file, "utf8");
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const fmTitle = fm && /^title:\s*["']?(.+?)["']?\s*$/m.exec(fm[1]);
  if (fmTitle) return fmTitle[1];
  const h1 = /^#\s+(.+?)\s*#*\s*$/m.exec(fm ? text.slice(fm[0].length) : text);
  if (h1) return h1[1];
  const name = path.basename(file).replace(MARKDOWN, "");
  return name === "index" ? path.basename(path.dirname(file)) : name;
}

// The pages under a folder: its Markdown files, and its subfolders that have an index.md
export function childPages(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .map((d) => {
      const file = d.isDirectory()
        ? ["index.md", "index.mdx"].map((i) => path.join(dir, d.name, i)).find(fs.existsSync)
        : isMarkdown(d.name) && !d.name.startsWith("index.") && path.join(dir, d.name);
      return file && { title: titleOf(file), url: pageUrl(path.relative(DOCS, file).split(path.sep).join("/")) };
    })
    .filter(Boolean)
    .sort((a, b) => a.title.localeCompare(b.title));
}
