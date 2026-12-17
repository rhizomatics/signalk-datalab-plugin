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
          items: [{ label: "Overview", link: `/#${h.slug}` }, ...children],
        });
      } else {
        items.push({ label: h.text, link: `/#${h.slug}` });
      }
      i = j;
    }
    return items;
  };

  return build(0, 2);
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
  // Behind code-server's port proxy (npm run dev:proxy) requests come with code-server's host name,
  // which Vite's dev server otherwise refuses
  vite: BASE === "/" ? {} : { server: { allowedHosts: true } },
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
        src: "../assets/logo.svg",
        replacesTitle: false,
      },
      social: [{ icon: "github", label: "GitHub", href: "https://github.com/rhizomatics/signalk-datalab-plugin" }],
      customCss: ["./src/styles/docs.css"],
      sidebar: [
        { label: "Readme", link: "/" },
        ...readmeSidebar(),
        // The repo's docs/ folder, one group per subfolder
        ...fs
          .readdirSync("../docs", { withFileTypes: true })
          .filter((d) => d.isDirectory())
          .map((d) => sidebarGroup(`../docs/${d.name}`)),
      ],
      plugins: [starlightLlmsTxt()],
    }),
  ],
});
