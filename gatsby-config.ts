// This file is also this tree's stack MARKER -- `nen shu detect` reads it.
import type { GatsbyConfig } from 'gatsby';
import { siteConfig } from './site.config';

const showPricing = process.env.SHOW_PRICING === 'true';

const config: GatsbyConfig = {
  // GitHub Pages serves a project site under /<repository>/ until a custom domain is set; .github/workflows/pages.yml
  // passes the base path actions/configure-pages reports (empty on a custom domain) with PREFIX_PATHS=true.
  pathPrefix: process.env.PATH_PREFIX || undefined,
  siteMetadata: {
    title: siteConfig.siteTitle,
    siteUrl: siteConfig.siteUrl,
    description: 'Bankai is an open-source, AI-driven development lifecycle for Claude Code, Codex, Grok Build and Antigravity. Deterministic CLI ops, governed agents, per-stack handbooks.',
    showPricing,
  },
  graphqlTypegen: false,
  trailingSlash: 'always',
  plugins: [
    'gatsby-plugin-postcss',
    'gatsby-source-bankai',
    { resolve: 'gatsby-source-filesystem', options: { name: 'docs', path: `${__dirname}/src/content/docs` } },
    {
      resolve: 'gatsby-plugin-mdx',
      options: {
        extensions: ['.mdx'],
        mdxOptions: { remarkPlugins: [require('remark-gfm')] },
        // Heading ids, so the table-of-contents links resolve (no anchor icon, no extra markup).
        gatsbyRemarkPlugins: [{ resolve: 'gatsby-remark-autolink-headers', options: { icon: false, maintainCase: false } }],
      },
    },
    {
      resolve: 'gatsby-plugin-sitemap',
      options: {
        // The hidden pricing page is never in the sitemap, flag or no flag.
        excludes: [siteConfig.pricing.path, '/404/', '/404.html', '/dev-404-page/'],
      },
    },
    {
      resolve: 'gatsby-plugin-manifest',
      options: {
        name: 'bankai',
        short_name: 'bankai',
        start_url: '/',
        background_color: '#0A0C10',
        theme_color: '#0A0C10',
        display: 'minimal-ui',
        // The plugin generates the icon set from the brand's 512 px app icon into public/icons/ (no copied binaries).
        // The maskable variant (src/brand/logo/favicon/icon-512-maskable.png) is a later, explicit addition.
        icon: 'src/brand/logo/favicon/icon-512.png',
        include_favicon: false,
      },
    },
  ],
};

export default config;
