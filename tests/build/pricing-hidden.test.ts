import { spawn } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve, join } from 'node:path';
import { forbiddenPattern } from '../helpers/forbidden';
import { generated } from '../helpers/generated';
import type { SkillNode } from '../../src/features/docs/SkillDetailFragment';
import sources from '../../sources.json';
import names from '../../src/data/names.json';
import { hasPendingSourceKey, isPendingSourceEntry } from '../../scripts/sources/skill-docs.mjs';

const root = resolve(__dirname, '..', '..');
/** Skill code names that are not ordinary English words: the ones a commercial page must not show. */
const codeNames = Object.keys(names.skills).filter((k) => !names.plainWordSkills.includes(k));
const pub = resolve(root, 'public');

/** A full gatsby build, spawned asynchronously so the vitest worker's event loop stays responsive (a synchronous two-minute build times out the worker's RPC heartbeat in CI). */
function build(env: Record<string, string>) {
  return new Promise<void>((done, fail) => {
    const child = spawn('pnpm', ['build'], { cwd: root, stdio: 'inherit', shell: process.platform === 'win32', env: { ...process.env, NODE_ENV: 'production', GATSBY_TELEMETRY_DISABLED: '1', ...env } });
    child.on('error', fail);
    child.on('exit', (code) => (code === 0 ? done() : fail(new Error(`pnpm build exited ${code}`))));
  });
}
function walk(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const html = (rel: string) => readFileSync(resolve(pub, rel), 'utf8');
const navAndFooterLinks = (page: string) => [...page.matchAll(/<(?:header|footer|nav)[\s\S]*?<\/(?:header|footer|nav)>/g)].flatMap((m) => [...m[0].matchAll(/href="([^"]+)"/g)].map((h) => h[1] ?? ''));

describe('production build (SHOW_PRICING unset)', () => {
  beforeAll(async () => { await build({ SHOW_PRICING: '' }); });
  it('does not emit the pricing page', () => {
    expect(existsSync(resolve(pub, 'pricing'))).toBe(false);
    expect(existsSync(resolve(pub, 'page-data', 'pricing'))).toBe(false);
  });
  it('keeps the pricing path out of the sitemap', () => {
    const sitemaps = readdirSync(pub).filter((f) => /^sitemap.*\.xml$/.test(f));
    expect(sitemaps.length).toBeGreaterThan(0);
    for (const f of sitemaps) expect(html(f)).not.toMatch(/\/pricing/);
  });
  it('links the pricing path from no nav or footer on any page', () => {
    const pages = walk(pub).filter((p) => p.endsWith('.html'));
    expect(pages.length).toBeGreaterThan(5);
    for (const p of pages) expect(navAndFooterLinks(readFileSync(p, 'utf8')).some((h) => h.includes('/pricing')), p).toBe(false);
  });
  it('contains none of the internal codenames in any page, page data, metadata or alt text', () => {
    const files = walk(pub).filter((p) => /\.(html|json|xml|txt)$/.test(p));
    for (const p of files) expect(readFileSync(p, 'utf8').match(forbiddenPattern), p).toBeNull();
  });
  it('renders both disclaimer lines verbatim in the footer of every page', () => {
    const full = 'Bankai is an independent open-source project. It is not affiliated with, endorsed by, or sponsored by the creators, publishers, or rights holders of any anime or manga whose terms inspired its names. All trademarks belong to their respective owners.';
    const short = 'Independent open-source project. Not affiliated with or endorsed by any anime or manga rights holder.';
    for (const p of ['index.html', 'services/index.html', 'docs/index.html']) {
      const page = html(p);
      expect(page).toContain(full);
      expect(page).toContain(short);
    }
  });
  it('shows no character name and no skill code name on the commercial services page', () => {
    const page = html('services/index.html').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<(?:header|footer)[\s\S]*?<\/(?:header|footer)>/g, '');
    for (const name of names.characterNames) expect(page.toLowerCase(), name).not.toMatch(new RegExp(`\\b${name}\\b`));
    for (const name of codeNames) expect(page.toLowerCase(), name).not.toMatch(new RegExp(`\\b${name.replace(/-/g, '\\-')}\\b`));
  });
  it('ships no pricing-page chunk and no source map when SHOW_PRICING is unset (a clean build)', () => {
    const files = readdirSync(pub);
    expect(files.filter((f) => f.includes('pricing-page')), 'pricing chunks').toEqual([]);
    expect(walk(pub).filter((p) => p.endsWith('.map')), 'source maps').toEqual([]);
  });
  it('keeps the landing JS under the 150 KB gzip budget (app + runtime + commons + the index chunk)', () => {
    const stats = JSON.parse(readFileSync(resolve(pub, 'webpack.stats.json'), 'utf8')) as { assetsByChunkName: Record<string, string[]> };
    const chunks = ['app', 'webpack-runtime', 'commons', 'component---src-pages-index-tsx'];
    let total = 0;
    for (const c of chunks) for (const a of stats.assetsByChunkName[c] ?? []) if (a.endsWith('.js')) total += gzipSync(readFileSync(resolve(pub, a))).length;
    expect(total, 'landing JS gzip bytes').toBeGreaterThan(20_000);
    expect(total, 'landing JS gzip bytes').toBeLessThan(150 * 1024);
  });
  it('renders the hero tagline and the sponsors and services sections with config values', () => {
    const page = html('index.html');
    expect(page).toContain('Agents do the work. You hold the gates.');
    expect(page).toContain('https://github.com/sponsors/zheref');
    expect(page).toContain('From');
    expect(page).toContain('$2,500');
    expect(page).toContain('data-tbd="true"');
  });
  it('renders each worked example citation at the pinned Hatsu commit in production HTML', () => {
    const { skills } = generated<{ skills: SkillNode[] }>('hatsu.json');
    const commit = sources.repos.hatsu.commit;
    for (const skill of skills.filter(({ hasPage }) => hasPage)) {
      const page = html(`docs/hatsu-guide/skills/${skill.name}/index.html`);
      const links = [...page.matchAll(/href="(https:\/\/github\.com\/zheref\/hatsu\/blob\/[^"/]+\/claude\/skills\/[^"/]+\/SKILL\.md#L[0-9]+)"/g)].map((match) => match[1]);
      const expected = skill.skillDoc?.examples.map(({ sourceRef }) => `https://github.com/zheref/hatsu/blob/${commit}/${sourceRef}`) ?? [];
      expect(links, skill.name).toEqual(expected);
    }
  });
  it('keeps #skill-<name> anchors on the Hatsu guide, emits dedicated skill pages for every pinned skill, and renders no pendingSource entry anywhere (cards, pages, routes, nav, search, sitemap)', () => {
    const guide = html('docs/hatsu-guide/index.html');
    const searchIndex = JSON.parse(html('search-index.json')) as { entries: Array<{ id: string; title: string; text: string; url: string; kind: string }> };
    const sitemaps = readdirSync(pub).filter((f) => /^sitemap.*\.xml$/.test(f)).map((f) => ({ name: f, body: html(f) }));
    expect(sitemaps.length).toBeGreaterThan(0);
    const htmlPages = walk(pub).filter((p) => p.endsWith('.html')).map((p) => ({ path: p, links: navAndFooterLinks(readFileSync(p, 'utf8')) }));
    expect(htmlPages.length).toBeGreaterThan(5);

    const published = Object.entries(names.skills).filter(([, entry]) => !hasPendingSourceKey(entry)).map(([name]) => name);
    for (const [name, entry] of Object.entries(names.skills)) {
      if (hasPendingSourceKey(entry)) {
        expect(isPendingSourceEntry(entry), `${name} valid pendingSource PR URL`).toBe(true);
        expect(guide, `${name} card`).not.toContain(`id="skill-${name}"`);
        expect(guide, `${name} page link`).not.toContain(`/docs/hatsu-guide/skills/${name}/`);
        expect(existsSync(resolve(pub, 'docs/hatsu-guide/skills', name)), `${name} page dir`).toBe(false);
        expect(existsSync(resolve(pub, 'page-data', 'docs/hatsu-guide/skills', name)), `${name} route page-data`).toBe(false);
        for (const page of htmlPages) {
          expect(page.links.some((h) => h.includes(`/skills/${name}`) || h.includes(`#skill-${name}`)), `${name} nav link on ${page.path}`).toBe(false);
        }
        expect(searchIndex.entries.some((e) => e.id === `skill:${name}` || e.url.includes(`/skills/${name}`) || e.url.includes(`#skill-${name}`)), `${name} in search-index.json`).toBe(false);
        for (const sm of sitemaps) {
          expect(sm.body, `${name} in ${sm.name}`).not.toContain(`/docs/hatsu-guide/skills/${name}`);
          expect(sm.body, `${name} anchor in ${sm.name}`).not.toContain(`skill-${name}`);
        }
      } else {
        expect(guide, `#skill-${name}`).toContain(`id="skill-${name}"`);
      }
    }
    for (const [name, entry] of Object.entries(names.agents)) {
      if (hasPendingSourceKey(entry)) {
        expect(isPendingSourceEntry(entry), `${name} valid pendingSource PR URL`).toBe(true);
        expect(guide, `${name} agent card`).not.toContain(`id="agent-${name}"`);
        expect(searchIndex.entries.some((e) => e.id === `agent:${name}` || e.url.includes(`#agent-${name}`)), `${name} in search-index.json`).toBe(false);
        for (const page of htmlPages) {
          expect(page.links.some((h) => h.includes(`#agent-${name}`)), `${name} nav link on ${page.path}`).toBe(false);
        }
        for (const sm of sitemaps) {
          expect(sm.body, `${name} in ${sm.name}`).not.toContain(`agent-${name}`);
        }
      }
    }
    expect(published.length).toBeGreaterThanOrEqual(63);
    expect(published).toEqual(expect.arrayContaining(['en', 'build', 'book', 'mukai']));
    for (const name of published) {
      const page = html(`docs/hatsu-guide/skills/${name}/index.html`);
      expect(page).toContain(`data-skill-page="${name}"`);
      expect(page).toContain(`/docs/hatsu-guide/#skill-${name}`);
    }
  });
});

describe('preview build (SHOW_PRICING=true)', () => {
  beforeAll(async () => { await build({ SHOW_PRICING: 'true' }); });
  it('renders the pricing page with every value tagged TBD from one config file', () => {
    const page = html('pricing/index.html');
    expect(page).toContain('data-testid="pricing-tiers"');
    expect(page).toContain('data-tier="solo"');
    expect(page).toContain('data-tier="team"');
    expect(page).toContain('data-tier="enterprise"');
    expect(page).toContain('$19');
    expect(page).toContain('$15');
    expect(page).toContain('$49');
    const tbdCount = (page.match(/data-tbd="true"/g) ?? []).length;
    expect(tbdCount).toBeGreaterThanOrEqual(6);
  });
  it('serves the pricing page with noindex, labels the tier only as the configured label, and shows no character name', () => {
    const page = html('pricing/index.html');
    expect(page).toMatch(/<meta name="robots" content="noindex, nofollow"/);
    expect(page).toContain('Cloud tier');
    const body = page.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<(?:header|footer)[\s\S]*?<\/(?:header|footer)>/g, '');
    for (const name of names.characterNames) expect(body.toLowerCase(), name).not.toMatch(new RegExp(`\\b${name}\\b`));
    for (const name of codeNames) expect(body.toLowerCase(), name).not.toMatch(new RegExp(`\\b${name.replace(/-/g, '\\-')}\\b`));
    expect(body.match(forbiddenPattern)).toBeNull();
  });
  it('still keeps the pricing path out of the sitemap and out of every nav and footer', () => {
    const sitemaps = readdirSync(pub).filter((x) => /^sitemap.*\.xml$/.test(x));
    expect(sitemaps.length, 'sitemap files at the public root (gatsby-plugin-sitemap writes sitemap-index.xml and sitemap-0.xml there)').toBeGreaterThan(0);
    for (const f of sitemaps) expect(html(f)).not.toMatch(/\/pricing/);
    for (const p of walk(pub).filter((x) => x.endsWith('.html'))) expect(navAndFooterLinks(readFileSync(p, 'utf8')).some((h) => h.includes('/pricing')), p).toBe(false);
  });
});
