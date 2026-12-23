// Makes docs/ pages, written for GitHub (and MkDocs before that), work on the site:
//
// - Relative links to other Markdown files, e.g. [RFC0001](../developer/rfcs/0001-server_notebooks.md),
//   become site URLs (/developer/rfcs/0001-server_notebooks/). A link to a file the site doesn't publish,
//   outside docs/ (planning/, notebooks/, ...), goes to that file on GitHub instead. A link to one of the site's
//   own pages in site/src/content/docs/, such as a live notebook page (.mdx), becomes its site URL too.
// - A link to the published site (SITE) goes to the same page under this build's base, so it works on a
//   preview too. README.md links to the site this way, since its relative links have to work on npm.
// - A link to a live notebook page (an .mdx page in site/src/content/docs/), relative or by its SITE address,
//   is shown as a button (.live-demo-button in src/styles/docs.css).
// - A paragraph holding only an MkDocs macro listing a section's pages, `{{ child_pills }}` or
//   `{{ pagetree(...) }}`, becomes a list of the pages in that folder.
// - A paragraph holding only `{{ notebook_source("signalk.py") }}` becomes that notebook's Python source, read
//   from notebooks/ at build time, as a highlighted code block in a collapsed <details>.
//
// A factory, so each document's plugin knows the file it's in (Sätteri's `fileURL`).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineMdastPlugin } from "satteri";
import { BASE, DOCS, REPO, SITE, childPages, isMarkdown, pageUrl } from "./doc-pages.mjs";

const GITHUB = "https://github.com/rhizomatics/signalk-datalab-plugin/blob/main/";
const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif)$/i;
const PAGE_LIST = /^\{\{\s*(child_pills|pagetree\([^)]*\))\s*\}\}$/;
// Quotes may arrive curly: smart punctuation runs before this plugin
const NOTEBOOK_SOURCE = /^\{\{\s*notebook_source\(\s*["'“‘]([\w.-]+\.py)["'”’]\s*\)\s*\}\}$/;
const NOTEBOOKS = path.join(REPO, "notebooks");
// The site's own pages, published like docs/ (see src/content.config.ts)
const SITE_PAGES = path.join(REPO, "site", "src", "content", "docs");

// <details><summary>Python source: name.py</summary> ```python ... ``` </details>, as mdast nodes with the
// HTML element names set, as github-alerts.mjs does. A missing notebook fails the build rather than the page.
function notebookSource(name) {
  const file = path.join(NOTEBOOKS, name);
  if (!fs.existsSync(file)) throw new Error(`notebook_source: no notebook ${posix(path.relative(REPO, file))}`);
  return {
    type: "blockquote",
    data: { hName: "details", hProperties: { className: ["notebook-source"] } },
    children: [
      {
        type: "paragraph",
        data: { hName: "summary" },
        children: [
          { type: "text", value: "Python source: " },
          { type: "inlineCode", value: name },
        ],
      },
      {
        type: "code",
        lang: "python",
        meta: `title="notebooks/${name}"`,
        value: fs.readFileSync(file, "utf8").trimEnd(),
      },
    ],
  };
}

const posix = (p) => p.split(path.sep).join("/");

export default ({ fileURL }) => {
  if (!fileURL || fileURL.protocol !== "file:") return null;
  const here = path.dirname(fileURLToPath(fileURL));

  const rewrite = (url) => {
    if (url?.startsWith(SITE + "/")) return BASE + url.slice(SITE.length + 1);
    if (!url || /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(url)) return url;
    const [, file, hash] = /^([^#?]*)(.*)$/.exec(url);
    const target = path.resolve(here, decodeURI(file));
    if (!target.startsWith(REPO + path.sep)) return url;
    const inDocs = target.startsWith(DOCS + path.sep);
    if (inDocs && isMarkdown(target)) return pageUrl(posix(path.relative(DOCS, target))) + hash;
    if (target.startsWith(SITE_PAGES + path.sep) && isMarkdown(target)) {
      return pageUrl(posix(path.relative(SITE_PAGES, target))) + hash;
    }
    // Images, and other files in docs/, are left for Astro to bundle
    if (inDocs || IMAGE.test(target)) return url;
    return GITHUB + posix(path.relative(REPO, target)) + hash;
  };

  // A link to one of the site's live notebook pages, which only the site can show: relative, to its .mdx file,
  // or by its address on the published site
  const isLivePage = (url) => {
    if (url?.startsWith(SITE + "/")) {
      const page = path.join(SITE_PAGES, decodeURI(new URL(url).pathname).replace(/\/$/, ""));
      return fs.existsSync(`${page}.mdx`) || fs.existsSync(path.join(page, "index.mdx"));
    }
    if (!url || /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(url)) return false;
    const target = path.resolve(here, decodeURI(/^([^#?]*)/.exec(url)[1]));
    return target.startsWith(SITE_PAGES + path.sep) && target.endsWith(".mdx");
  };

  const relink = (node, ctx) => {
    if (node.type === "link" && isLivePage(node.url)) {
      ctx.setProperty(node, "data", { hProperties: { className: ["live-demo-button", "not-content"] } });
    }
    const url = rewrite(node.url);
    if (url !== node.url) ctx.setProperty(node, "url", url);
  };

  return defineMdastPlugin({
    name: "doc-links",
    link: relink,
    definition: relink,
    paragraph(node, ctx) {
      // Smart punctuation can split the text into several nodes
      if (!node.children?.length || !node.children.every((c) => c.type === "text")) return;
      const text = node.children
        .map((c) => c.value)
        .join("")
        .trim();
      const notebook = NOTEBOOK_SOURCE.exec(text);
      if (notebook) return ctx.replaceNode(node, notebookSource(notebook[1]));
      if (!PAGE_LIST.test(text)) return;
      ctx.replaceNode(node, {
        type: "list",
        ordered: false,
        spread: false,
        children: childPages(here).map(({ title, url }) => ({
          type: "listItem",
          spread: false,
          children: [
            { type: "paragraph", children: [{ type: "link", url, children: [{ type: "text", value: title }] }] },
          ],
        })),
      });
    },
  });
};
