import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { i18nLoader } from "@astrojs/starlight/loaders";
import { docsSchema, i18nSchema } from "@astrojs/starlight/schema";
import { pageId, titleOf } from "../doc-pages.mjs";

// The repo's docs/ folder is written for GitHub, so it's read in place rather than copied here. One
// collection can have only one loader, so a single glob from the repo root covers both docs/ and this
// site's own pages (index.mdx, 404.md), in place of Starlight's docsLoader().
const SOURCES = ["docs/", "site/src/content/docs/"];

// Ids relative to whichever of the two folders the page is in
function generateId({ entry, data }: { entry: string; data: Record<string, unknown> }) {
  if (typeof data.slug === "string") return data.slug;
  return pageId(entry.slice(SOURCES.find((s) => entry.startsWith(s))!.length));
}

// Pages with no title in frontmatter take their `# Heading`; src/styles/docs.css hides that heading, as
// Starlight prints the title above it
function repoDocsLoader() {
  const loader = glob({
    base: "..",
    pattern: SOURCES.map((s) => `${s}**/*.{md,mdx}`),
    generateId,
  });
  return {
    ...loader,
    load: (context: Parameters<typeof loader.load>[0]) =>
      loader.load({
        ...context,
        parseData: (props) =>
          context.parseData(
            props.data.title || !props.filePath
              ? props
              : { ...props, data: { ...props.data, title: titleOf(props.filePath) } },
          ),
      }),
  };
}

export const collections = {
  docs: defineCollection({ loader: repoDocsLoader(), schema: docsSchema() }),
  // Starlight looks up its UI strings here on every page; defining the
  // collection, even with no translations, stops Astro warning that it's missing
  i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema() }),
};
