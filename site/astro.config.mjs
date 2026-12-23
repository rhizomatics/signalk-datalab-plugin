import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLlmsTxt from "starlight-llms-txt";
import fs from "node:fs";
import path from "node:path";
import GithubSlugger from "github-slugger";
import { satteri } from "@astrojs/markdown-satteri";
import { unified } from "@astrojs/markdown-remark";
import mdx from "@astrojs/mdx";
import { remarkMarimo } from "@marimo-team/mdx-marimo/remark";
import githubAlerts from "./github-alerts.mjs";
import docLinks from "./doc-links.mjs";
import proxyBase from "./proxy-base.mjs";
import { BASE, sidebarGroup } from "./doc-pages.mjs";

function readmeSidebar() {
  const md = fs.readFileSync("../README.md", "utf8");
  const slugger = new GithubSlugger();
  const headings = [];

  for (const m of md.matchAll(/^(#{2,4})\s+(.+)$/gm)) {
    const text = m[2]
      .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[*`_~]/g, "")
      .trim();
    headings.push({ level: m[1].length, text, slug: slugger.slug(text) });
  }

  const build = (start, level, end = headings.length) => {
    const items = [];
    let i = start;
    while (i < end) {
      const h = headings[i];
      if (h.level !== level) {
        i++;
        continue;
      }
      // find children before the next heading of same-or-higher level
      let j = i + 1;
      while (j < end && headings[j].level > level) j++;
      const children = build(i + 1, level + 1, j);
      if (children.length) {
        items.push({
          label: h.text,
          collapsed: true,
          items: [{ label: "Overview", link: `${BASE}#${h.slug}` }, ...children],
        });
      } else {
        items.push({ label: h.text, link: `${BASE}#${h.slug}` });
      }
      i = j;
    }
    return items;
  };

  return build(0, 2);
}

// The uv for mdx-marimo's build: the one on the PATH, outside node_modules. npm run puts node_modules/.bin first,
// where @manzt/uv's stand-in would download a uv of its own, older than uv.toml needs.
function uvOnPath() {
  for (const dir of (process.env.PATH ?? "").split(path.delimiter)) {
    const uv = path.join(dir, process.platform === "win32" ? "uv.exe" : "uv");
    if (!dir.includes("node_modules") && fs.existsSync(uv)) return uv;
  }
  throw new Error("uv isn't on the PATH: the live notebook pages (.mdx) need it to build");
}

function allowedHosts() {
  return (process.env.DOCS_ALLOWED_HOSTS ?? "")
    .split(",")
    .map((h) => h.trim())
    .filter(Boolean);
}

// Page views: GoatCounter, cookieless, so no consent banner (hq policies/project_standards.md). Only in the
// GitHub Actions build that publishes the site, so local builds and previews aren't counted.
const goatcounterHead =
  process.env.GITHUB_ACTIONS === "true"
    ? [
        {
          tag: "script",
          attrs: {
            "data-goatcounter": "https://signalk-datalab.goatcounter.com/count",
            async: true,
            src: "//gc.zgo.at/count.js",
          },
        },
      ]
    : [];

export default defineConfig({
  site: "https://signalk-datalab.rhizomatics.org.uk",
  base: BASE,
  vite: {
    plugins: [proxyBase(BASE)],
    // Behind code-server's port proxy (npm run dev:proxy) requests come with code-server's host name,
    // which Vite's dev server otherwise refuses. Otherwise DOCS_ALLOWED_HOSTS (comma-separated, set in
    // your own environment, e.g. mise.local.toml) lets the dev server be browsed by another host's name.
    server: { allowedHosts: BASE === "/" ? allowedHosts() : true },
  },
  markdown: {
    // README.md and docs/ use GitHub's `> [!NOTE]` alerts; show them as Starlight asides. Their relative
    // links to other .md files become site URLs.
    processor: satteri({ mdastPlugins: [githubAlerts, docLinks] }),
  },
  integrations: [
    starlight({
      title: "SignalK Data Lab Plugin",
      head: goatcounterHead,
      // The 404 page is src/content/docs/404.md, built like any other page;
      // Starlight's own /404 route would build the same path twice
      disable404Route: true,
      logo: {
        src: "../docs/assets/logo.svg",
        replacesTitle: false,
      },
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/rhizomatics/signalk-datalab-plugin" }],
      customCss: ["./src/styles/docs.css"],
      sidebar: [
        { label: "Readme", link: BASE },
        ...readmeSidebar(),
        // The repo's docs/ folder, one group per subfolder, apart from the images in docs/assets/
        ...fs
          .readdirSync("../docs", { withFileTypes: true })
          .filter((d) => d.isDirectory() && d.name !== "assets")
          .map((d) => sidebarGroup(`../docs/${d.name}`)),
      ],
      plugins: [starlightLlmsTxt()],
    }),
    // .mdx pages can hold live marimo cells (mdx-marimo), which run in the reader's browser. Its remark plugin
    // needs the unified processor, so .mdx pages use that while .md pages stay on Sätteri; Starlight's own
    // Markdown transforms (asides, heading anchors) don't run on .mdx pages, so they use its components
    // instead. Starlight adds no mdx() of its own when one is configured, and this comes after it so that Starlight's
    // code blocks (Expressive Code) work on .mdx pages. The plugin runs the cells once at build
    // time, with uv.
    mdx({
      optimize: true,
      processor: unified({ remarkPlugins: [[remarkMarimo, { compiler: { uvCommand: uvOnPath() } }]] }),
    }),
  ],
});
