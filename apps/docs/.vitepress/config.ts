import { defineConfig } from "vitepress";
import { withMermaid } from "vitepress-plugin-mermaid";

// Served from https://riz007.github.io/ariamend/. Override with DOCS_BASE for another host.
const base = process.env.DOCS_BASE ?? "/ariamend/";

export default withMermaid(
  defineConfig({
    title: "Ariamend",
    description:
      "Fixes accessibility findings in storefront source code and proves every fix with plain-code gates before a person sees it.",
    base,
    lang: "en",
    cleanUrls: true,
    lastUpdated: true,
    head: [["link", { rel: "icon", type: "image/svg+xml", href: `${base}logo.svg` }]],
    themeConfig: {
      logo: "/logo.svg",
      nav: [
        { text: "Guide", link: "/guide/what-is-ariamend" },
        { text: "Accessibility", link: "/accessibility/what-gets-fixed" },
        { text: "Security", link: "/security/model" },
        { text: "Reference", link: "/reference/configuration" },
      ],
      sidebar: [
        {
          text: "Guide",
          items: [
            { text: "What is Ariamend?", link: "/guide/what-is-ariamend" },
            { text: "Getting started", link: "/guide/getting-started" },
            { text: "How it works", link: "/guide/how-it-works" },
            { text: "Frameworks", link: "/guide/frameworks" },
            { text: "GitHub Actions", link: "/guide/github-actions" },
          ],
        },
        {
          text: "Accessibility",
          items: [
            { text: "What gets fixed", link: "/accessibility/what-gets-fixed" },
            { text: "ARIA fixes, with examples", link: "/accessibility/aria-fixes" },
            { text: "The gates", link: "/accessibility/gates" },
            { text: "What it does not claim", link: "/accessibility/honesty" },
          ],
        },
        {
          text: "Security",
          items: [
            { text: "Security model", link: "/security/model" },
            { text: "Prompt injection", link: "/security/prompt-injection" },
            { text: "Isolating your project's code", link: "/security/sandbox" },
          ],
        },
        {
          text: "Reference",
          items: [
            { text: "Configuration", link: "/reference/configuration" },
            { text: "Command line", link: "/reference/cli" },
            { text: "Action inputs and outputs", link: "/reference/action" },
            { text: "Evidence pack", link: "/reference/evidence-pack" },
          ],
        },
      ],
      socialLinks: [{ icon: "github", link: "https://github.com/riz007/ariamend" }],
      editLink: {
        pattern: "https://github.com/riz007/ariamend/edit/main/apps/docs/:path",
        text: "Edit this page on GitHub",
      },
      search: { provider: "local" },
      footer: {
        message: "MIT licensed. Ariamend never claims a site is accessible or compliant.",
      },
    },
    mermaid: {},
  }),
);
