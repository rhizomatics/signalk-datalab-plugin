// Makes docs/ pages, written for GitHub (and MkDocs before that), work on the site:
//
// - Relative links to other Markdown files, e.g. [RFC0001](../developer/rfcs/0001-server_notebooks.md),
//   become site URLs (/developer/rfcs/0001-server_notebooks/). A link to a file the site doesn't publish,
//   outside docs/ (planning/, notebooks/, ...), goes to that file on GitHub instead.
// - A paragraph holding only an MkDocs macro listing a section's pages, `{{ child_pills }}` or
//   `{{ pagetree(...) }}`, becomes a list of the pages in that folder.
//
// A factory, so each document's plugin knows the file it's in (Sätteri's `fileURL`).
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineMdastPlugin } from "satteri";
import { DOCS, REPO, childPages, isMarkdown, pageUrl } from "./doc-pages.mjs";

const GITHUB = "https://github.com/rhizomatics/signalk-datalab-plugin/blob/main/";
const IMAGE = /\.(png|jpe?g|gif|svg|webp|avif)$/i;
const PAGE_LIST = /^\{\{\s*(child_pills|pagetree\([^)]*\))\s*\}\}$/;

const posix = (p) => p.split(path.sep).join("/");

export default ({ fileURL }) => {
  if (!fileURL || fileURL.protocol !== "file:") return null;
  const here = path.dirname(fileURLToPath(fileURL));

  const rewrite = (url) => {
    if (!url || /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(url)) return url;
    const [, file, hash] = /^([^#?]*)(.*)$/.exec(url);
    const target = path.resolve(here, decodeURI(file));
    if (!target.startsWith(REPO + path.sep)) return url;
    const inDocs = target.startsWith(DOCS + path.sep);
    if (inDocs && isMarkdown(target)) return pageUrl(posix(path.relative(DOCS, target))) + hash;
    // Images, and other files in docs/, are left for Astro to bundle
    if (inDocs || IMAGE.test(target)) return url;
    return GITHUB + posix(path.relative(REPO, target)) + hash;
  };

  const relink = (node, ctx) => {
    const url = rewrite(node.url);
    if (url !== node.url) ctx.setProperty(node, "url", url);
  };

  return defineMdastPlugin({
    name: "doc-links",
    link: relink,
    definition: relink,
    paragraph(node, ctx) {
      const only = node.children?.length === 1 ? node.children[0] : undefined;
      if (only?.type !== "text" || !PAGE_LIST.test(only.value.trim())) return;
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
