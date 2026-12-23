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

// The path the site is served under: / when published. SITE_BASE sets another, e.g. for a preview behind
// code-server's port proxy (npm run dev:proxy).
export const BASE = (process.env.SITE_BASE ?? "/").replace(/\/?$/, "/");

// Where the site is published. README.md and docs/ can link to its pages by this address, which works on GitHub
// and npm too; on the site those links go to the same page under BASE.
export const SITE = "https://signalk-datalab.rhizomatics.org.uk";

export const pageUrl = (rel) => {
  const id = pageId(rel);
  return id === "index" ? BASE : `${BASE}${id}/`;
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

// Sidebar entries for a folder of docs/: its index.md as "Overview", then its pages, then a collapsed group
// for each subfolder. Starlight's `autogenerate` can't be used: it finds a folder's pages by their path
// under site/src/content/docs/, which pages loaded from docs/ aren't in.
export function sidebarFor(dir) {
  const rel = (file) => path.relative(DOCS, file).split(path.sep).join("/");
  const entries = fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
  const items = [];
  for (const d of entries) {
    const file = path.join(dir, d.name);
    if (d.isFile() && isMarkdown(d.name)) {
      const id = pageId(rel(file));
      items.push(d.name.startsWith("index.") ? { label: "Overview", slug: id } : { slug: id });
    }
  }
  // Overview first
  items.sort((a, b) => (b.label === "Overview") - (a.label === "Overview"));
  for (const d of entries) {
    if (d.isDirectory()) items.push(sidebarGroup(path.join(dir, d.name)));
  }
  return items;
}

// Labels for the standard sections (hq policies/docs.md), which mostly have no index.md: on Starlight, an index page
// holding only a list of its section's pages adds nothing the sidebar doesn't show
const SECTION_LABELS = {
  usage: "Usage",
  configuration: "Configuration",
  help: "Help",
  developer: "Developer",
  rfcs: "RFCs",
};

// A collapsed group for a folder, labelled with its index.md's title, else its standard section label, else the folder
// name
export function sidebarGroup(dir) {
  const index = ["index.md", "index.mdx"].map((i) => path.join(dir, i)).find(fs.existsSync);
  const name = path.basename(dir);
  return {
    label: index ? titleOf(index) : (SECTION_LABELS[name] ?? name[0].toUpperCase() + name.slice(1)),
    collapsed: true,
    items: sidebarFor(dir),
  };
}
