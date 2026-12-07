import type { GatsbyNode } from 'gatsby';
import path from 'node:path';
import fs from 'node:fs';
import { siteConfig } from './site.config';

const DOCS_DATA_SLICES = ['skills', 'agents', 'gates', 'tiers', 'phases', 'profiles', 'config', 'verbs', 'handbooks', 'ux', 'changelog'] as const;
type DocNode = { id: string; frontmatter: { slug: string; title: string; description?: string; order?: number; section?: string; data?: string[] | null }; internal: { contentFilePath: string }; excerpt: string };

export const createSchemaCustomization: GatsbyNode['createSchemaCustomization'] = ({ actions }) => {
  actions.createTypes(`
    type Mdx implements Node { frontmatter: MdxFrontmatter! }
    type MdxFrontmatter { slug: String!, title: String!, description: String, order: Int, section: String, data: [String] }
  `);
};

export const createPages: GatsbyNode['createPages'] = async ({ graphql, actions, reporter }) => {
  const { createPage } = actions;
  const result = await graphql<{ allMdx: { nodes: DocNode[] }; allHatsuSkill: { nodes: Array<{ name: string; hasPage: boolean | null }> } }>(`
    query DocPages {
      allMdx(sort: { frontmatter: { order: ASC } }) { nodes { id frontmatter { slug title description order section data } internal { contentFilePath } excerpt(pruneLength: 240) } }
      allHatsuSkill(filter: { hasPage: { eq: true } }, sort: { order: ASC }) { nodes { name hasPage } }
    }
  `);
  if (result.errors || !result.data) { reporter.panicOnBuild('docs query failed', result.errors); return; }
  const template = path.resolve('src/templates/DocPage.tsx');
  const docs = result.data.allMdx.nodes;
  for (const node of docs) {
    // The page carries only the data slices its frontmatter lists; an unknown slice name is a build error, not a silent empty page.
    const wanted = node.frontmatter.data ?? [];
    const unknown = wanted.filter((w) => !(DOCS_DATA_SLICES as readonly string[]).includes(w));
    if (unknown.length) { reporter.panicOnBuild(`${node.internal.contentFilePath}: unknown data slice(s) ${unknown.join(', ')}; allowed: ${DOCS_DATA_SLICES.join(', ')}`); return; }
    const flags = Object.fromEntries(DOCS_DATA_SLICES.map((k) => [k, wanted.includes(k)]));
    createPage({
      path: `/docs/${node.frontmatter.slug}/`.replace('/docs/index/', '/docs/'),
      component: `${template}?__contentFilePath=${node.internal.contentFilePath}`,
      context: { id: node.id, slug: node.frontmatter.slug, ...flags },
    });
  }

  // Generated handbooks reference: index page + one page per collected markdown source file.
  const hbResult = await graphql<{ allHandbookDoc: { nodes: Array<{ id: string; slug: string }> } }>(`
    query HandbookDocPages { allHandbookDoc(sort: { order: ASC }) { nodes { id slug } } }
  `);
  if (hbResult.errors || !hbResult.data) { reporter.panicOnBuild('handbook docs query failed', hbResult.errors); return; }
  createPage({
    path: '/docs/handbooks/reference/',
    component: path.resolve('src/templates/HandbooksReferencePage.tsx'),
    context: {},
  });
  const handbookDocTemplate = path.resolve('src/templates/HandbookDocPage.tsx');
  for (const hbDoc of hbResult.data.allHandbookDoc.nodes) {
    createPage({
      path: `/docs/handbooks/reference/${hbDoc.slug}/`,
      component: handbookDocTemplate,
      context: { id: hbDoc.id, slug: hbDoc.slug },
    });
  }
  reporter.info(`handbooks reference: created index + ${hbResult.data.allHandbookDoc.nodes.length} generated page(s)`);

  const skillTemplate = path.resolve('src/templates/SkillPage.tsx');
  for (const skill of result.data.allHatsuSkill.nodes) {
    createPage({
      path: `/docs/hatsu-guide/skills/${skill.name}/`,
      component: skillTemplate,
      context: { name: skill.name },
    });
  }
  // The pricing page exists only when SHOW_PRICING=true (local and preview builds); production never creates it.
  if (siteConfig.pricing.enabled) {
    createPage({ path: siteConfig.pricing.path, component: path.resolve('src/templates/PricingPage.tsx'), context: {} });
    reporter.info(`SHOW_PRICING=true: created ${siteConfig.pricing.path}`);
  } else {
    reporter.info(`SHOW_PRICING unset: ${siteConfig.pricing.path} is not built`);
  }
};

/** The local search index: docs pages, skills, agents and nen verbs, written once for FlexSearch to load lazily on the docs pages. */
export const onPostBuild: GatsbyNode['onPostBuild'] = async ({ graphql, reporter }) => {
  const result = await graphql<{
    allMdx: { nodes: DocNode[] };
    allHatsuSkill: { nodes: Array<{ name: string; alias: string | null; description: string | null; hasPage: boolean | null }> };
    allHatsuAgent: { nodes: Array<{ name: string; alias: string | null; description: string | null }> };
    allNenVerb: { nodes: Array<{ verb: string; purposeHtml: string | null }> };
    allHandbookDoc: { nodes: Array<{ slug: string; path: string; title: string; sectionLabel: string; excerpt: string | null }> };
  }>(`
    query SearchIndex {
      allMdx { nodes { id frontmatter { slug title description } internal { contentFilePath } excerpt(pruneLength: 400) } }
      allHatsuSkill { nodes { name alias description hasPage } }
      allHatsuAgent { nodes { name alias description } }
      allNenVerb { nodes { verb purposeHtml } }
      allHandbookDoc(sort: { order: ASC }) { nodes { slug path title sectionLabel excerpt } }
    }
  `);
  if (result.errors || !result.data) { reporter.panicOnBuild('search index query failed', result.errors); return; }
  const strip = (s: string | null | undefined) => (s ?? '').replace(/<[^>]+>/g, '');
  const entries = [
    ...result.data.allMdx.nodes.map((n) => ({ id: `doc:${n.frontmatter.slug}`, title: n.frontmatter.title, text: `${n.frontmatter.description ?? ''} ${n.excerpt}`, url: `/docs/${n.frontmatter.slug}/`.replace('/docs/index/', '/docs/'), kind: 'page' })),
    ...result.data.allHatsuSkill.nodes.map((n) => ({ id: `skill:${n.name}`, title: `${n.name} · ${n.alias ?? ''}`, text: strip(n.description), url: n.hasPage ? `/docs/hatsu-guide/skills/${n.name}/` : `/docs/hatsu-guide/#skill-${n.name}`, kind: 'skill' })),
    ...result.data.allHatsuAgent.nodes.map((n) => ({ id: `agent:${n.name}`, title: `${n.name} · ${n.alias ?? ''}`, text: strip(n.description), url: `/docs/hatsu-guide/#agent-${n.name}`, kind: 'agent' })),
    ...result.data.allNenVerb.nodes.map((n) => ({ id: `verb:${n.verb}`, title: n.verb, text: strip(n.purposeHtml), url: `/docs/nen-reference/#verb-${n.verb.replace(/\s+/g, '-')}`, kind: 'verb' })),
    { id: 'doc:handbooks/reference', title: 'Handbooks reference', text: 'Hatsu rulebooks, handbook families, per-stack rule indexes, stack matrix, port rulings, MIGRATION and PUBLIC-REDACTION.', url: '/docs/handbooks/reference/', kind: 'page' },
    ...result.data.allHandbookDoc.nodes.map((n) => ({ id: `handbook:${n.slug}`, title: `${n.title} · ${n.sectionLabel}`, text: `${n.path} ${n.excerpt ?? ''}`, url: `/docs/handbooks/reference/${n.slug}/`, kind: 'handbook' })),
  ];
  fs.mkdirSync(path.resolve('public'), { recursive: true });
  fs.writeFileSync(path.resolve('public/search-index.json'), JSON.stringify({ generatedAt: new Date().toISOString(), entries }));
  reporter.info(`search index: ${entries.length} entries`);
};

export const onCreateWebpackConfig: GatsbyNode['onCreateWebpackConfig'] = ({ actions, stage, getConfig }) => {
  if (stage === 'develop') {
    const config = getConfig();
    // Gatsby's legacy ESLint plugin is incompatible with this project's ESLint 9 setup; use pnpm lint instead.
    config.plugins = config.plugins?.filter((plugin: { constructor?: { name?: string } }) => plugin?.constructor?.name !== 'ESLintWebpackPlugin');
    actions.replaceWebpackConfig(config);
  }
  actions.setWebpackConfig({
    resolve: {
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@config': path.resolve(__dirname, 'site.config.ts'),
        // The compact module build: no Worker, so no file:// URL of the build host is baked into the vendor chunk (CWE-540).
        flexsearch$: path.resolve(__dirname, 'node_modules/flexsearch/dist/flexsearch.compact.module.min.js'),
      },
    },
    // No source maps in the production artifact: they carry the build host's absolute paths (CWE-540) and are dead bytes on a static host.
    ...(stage === 'build-javascript' ? { devtool: false } : {}),
  });
};
