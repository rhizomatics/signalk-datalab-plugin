import { defineConfig } from "astro/config";
import starlight from "@astrojs/starlight";
import starlightLlmsTxt from "starlight-llms-txt";
import fs from "node:fs";
import GithubSlugger from "github-slugger";
import { satteri } from "@astrojs/markdown-satteri";
import githubAlerts from "./github-alerts.mjs";
import docLinks from "./doc-links.mjs";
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

// code-server's port preview, /proxy/<port>/, drops that prefix before passing a request on, while the browser keeps
// it in the address bar. So the site is built with the prefix as its base (npm run dev:proxy), and the dev server
// puts it back on requests that arrive without it. Requests through /absproxy/<port>/ keep their prefix and pass
// through unchanged.
const restoreBase = {
  name: "restore-base",
  configureServer(server) {
    if (BASE === "/") return;
    // First in the stack, ahead of Astro's own middleware that strips the base
    server.middlewares.stack.unshift({
      route: "",
      handle: (req, _res, next) => {
        if (req.url && !req.url.startsWith(BASE) && req.url !== BASE.slice(0, -1)) req.url = BASE + req.url.slice(1);
        next();
      },
    });
  },
};

export default defineConfig({
  site: "https://signalk-datalab.rhizomatics.org.uk",
  base: BASE,
  vite: {
    plugins: [restoreBase],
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
  ],
});
