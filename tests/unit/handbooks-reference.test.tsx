import * as React from 'react';
import { onTestFinished } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, resolve } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { collectHandbooks, docSlugForPath } from '../../scripts/sources/handbooks.mjs';
import { renderMarkdown, slugifyHeading } from '../../scripts/sources/markdown.mjs';
import { repoDir } from '../../scripts/sources/lib.mjs';
import { generated } from '../helpers/generated';
import { mockStaticQuery, buildStaticData } from '../helpers/staticQuery';
import HandbooksReferencePage, { type HandbooksReferenceData } from '@/templates/HandbooksReferencePage';
import HandbookDocPage, { type HandbookDocData } from '@/templates/HandbookDocPage';

type CollectedHandbooks = {
  version: string;
  commit: string;
  readAt: string;
  repoUrl: string;
  sourceRef: string;
  families: Array<{ family: string; where: string; prefix: string; slug: string | null; anchor: string | null; available: boolean; reason: string | null }>;
  referenceStacks: Array<{
    id: string;
    label: string;
    prefix: string;
    available: boolean;
    reason: string | null;
    overviewFiles: Array<{ path: string; name: string; slug: string; title: string; sourceUrl: string }>;
    ruleFiles: Array<{ path: string; name: string; slug: string; title: string; sourceUrl: string }>;
  }>;
  stackMatrix: { path: string; available: boolean; reason: string | null; slug: string | null; title: string; sourceUrl: string; scenarios: Array<{ scenarioId: string; platform: string; handbook: string; scaffoldIds: string }> };
  ports: { available: boolean; reason: string | null; index: { path: string; slug: string; title: string; sourceUrl: string } | null; pairs: Array<{ from: string; to: string; path: string; name: string; slug: string; title: string; sourceUrl: string }> };
  metaDocs: Array<{ path: string; title: string; description: string; slug: string | null; sourceUrl: string; available: boolean; reason: string | null }>;
  docs: Array<{
    slug: string;
    path: string;
    title: string;
    category: string;
    stackId: string | null;
    sectionLabel: string;
    sourceUrl: string;
    html: string;
    toc: Array<{ id: string; title: string }>;
    excerpt: string;
    prevSlug: string | null;
    prevTitle: string | null;
    nextSlug: string | null;
    nextTitle: string | null;
  }>;
  missingFiles: Array<{ path: string; category: string; reason: string }>;
};

const hb = generated<CollectedHandbooks>('handbooks.json');
const hbDir = repoDir('handbooks');

function listMdUnder(root: string, relDir: string): string[] {
  const full = resolve(root, relDir);
  if (!existsSync(full)) return [];
  return readdirSync(full, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.md'))
    .map((d) => posix.join(relDir, d.name))
    .sort((a, b) => a.localeCompare(b));
}

beforeAll(async () => {
  await mockStaticQuery(buildStaticData());
});

describe('generated handbooks reference completeness', () => {
  it('updates the desktop name in surface lists and preserves the reviewer check', () => {
    const html = hb.docs.map((doc) => doc.html).join(' ');
    expect(html).toContain('Grok Build <code>.cursor/rules/</code>');
    expect(html).toContain('Cursor Bugbot');
    expect(html).not.toMatch(/Cursor <code>\.cursor|VS Code, Cursor, Zed|Codex \/ Cursor \/ Antigravity/);
  });

  it('covers all 13 rule families, every stack file, the stack matrix, all 6 port pairs + INDEX, MIGRATION and PUBLIC-REDACTION', () => {
    expect(hb.families.length).toBeGreaterThanOrEqual(13);

    const generatedByPath = new Map(hb.docs.map((d) => [d.path, d]));
    const slugs = hb.docs.map((d) => d.slug);
    expect(new Set(slugs).size).toBe(slugs.length);

    // Every stack directory in the handbooks tree must have all its top-level and rules/*.md files generated.
    const requiredStacks = ['swiftui-tca-uzf-v2', 'compose-uzf-v2', 'react-uzf-v1', 'bankai-machinery'];
    const actualStacks = readdirSync(resolve(hbDir, 'handbooks/stacks'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();
    for (const s of requiredStacks) expect(actualStacks).toContain(s);

    const expectedPaths: string[] = [];
    for (const f of hb.families) {
      if (f.where.endsWith('.md')) expectedPaths.push(f.where);
    }
    for (const stackId of actualStacks) {
      expectedPaths.push(...listMdUnder(hbDir, `handbooks/stacks/${stackId}`));
      expectedPaths.push(...listMdUnder(hbDir, `handbooks/stacks/${stackId}/rules`));
    }
    expectedPaths.push('handbooks/stack-matrix.md');
    expectedPaths.push(...listMdUnder(hbDir, 'handbooks/ports'));
    expectedPaths.push('MIGRATION.md', 'docs/PUBLIC-REDACTION.md');

    const uniqueExpected = [...new Set(expectedPaths)];
    const missingFromOutput = uniqueExpected.filter((p) => existsSync(resolve(hbDir, p)) && !generatedByPath.has(p));
    expect(missingFromOutput, 'handbooks files missing from generated reference output').toEqual([]);

    // Verify expected minimum counts for the four stacks and six directed port pairs.
    const stackById = Object.fromEntries(hb.referenceStacks.map((s) => [s.id, s]));
    expect(stackById['swiftui-tca-uzf-v2']?.ruleFiles.length).toBeGreaterThanOrEqual(16);
    expect(stackById['swiftui-tca-uzf-v2']?.overviewFiles.map((f) => f.name)).toEqual(expect.arrayContaining(['architecture.md', 'README.md']));
    expect(stackById['compose-uzf-v2']?.ruleFiles.length).toBeGreaterThanOrEqual(15);
    expect(stackById['react-uzf-v1']?.ruleFiles.length).toBeGreaterThanOrEqual(16);
    expect(stackById['bankai-machinery']?.overviewFiles.map((f) => f.name)).toEqual(expect.arrayContaining(['architecture.md', 'README.md']));
    expect(hb.ports.index?.path).toBe('handbooks/ports/INDEX.md');
    expect(hb.ports.pairs.length).toBeGreaterThanOrEqual(6);
    expect(hb.ports.pairs.map((pair) => pair.path).sort()).toEqual(listMdUnder(hbDir, 'handbooks/ports').filter((file) => !file.endsWith('/INDEX.md')).sort());
    expect(hb.referenceStacks.map((stack) => stack.id).sort()).toEqual(actualStacks);
    expect(hb.stackMatrix.available).toBe(true);
    expect(hb.stackMatrix.scenarios.length).toBeGreaterThanOrEqual(4);

    // Every generated doc has non-empty HTML and a GitHub source link at the pinned ref/commit.
    for (const doc of hb.docs) {
      expect(doc.html.trim().length, `${doc.path} rendered HTML`).toBeGreaterThan(0);
      expect(doc.sourceUrl, `${doc.path} sourceUrl`).toBe(`${hb.repoUrl}/blob/${hb.sourceRef}/${doc.path}`);
      expect(doc.html, `${doc.path} must not emit unprefixed root-absolute links`).not.toMatch(/href="\/(?!\/)/);
    }
  });
});

describe('handbooks collector degrade path', () => {
  it('collects the full pinned handbooks checkout deterministically with relative internal links', () => {
    const live = collectHandbooks(hbDir, {
      repoUrl: hb.repoUrl,
      ref: 'main',
      commit: hb.commit,
      readAt: hb.readAt,
    });
    expect(live.docs.length).toBe(hb.docs.length);
    expect(live.missingFiles).toEqual([]);
    const overview = live.docs.find((d) => d.path === 'handbooks/stacks/swiftui-tca-uzf-v2/rules/00-overview.md');
    expect(overview?.html).toContain('href="../01-folder-layout/"');
    const stackMatrixDoc = live.docs.find((d) => d.path === 'handbooks/stack-matrix.md');
    expect(stackMatrixDoc?.html).toContain('#stack-swiftui-tca-uzf-v2');
  });

  it('escapes replacement text before rendering and ignores headings in fenced examples', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hb-filter-'));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    mkdirSync(join(dir, 'handbooks'));
    writeFileSync(join(dir, 'handbooks/VERSION'), 'v0.13');
    writeFileSync(join(dir, 'README.md'), '| Family | Where | Prefix |\n|---|---|---|\n| UX | handbooks/ux-baseline.md | UX |\n| New | documentation | NEW |');
    const options = {
      repoUrl: hb.repoUrl, ref: 'main', commit: hb.commit, readAt: hb.readAt,
      redactSource: (text: string) => text.replace('Placeholder', '<img src=x onerror=alert(1)>'),
    };
    const file = join(dir, 'handbooks/ux-baseline.md');
    writeFileSync(file, '# Draft');
    expect(() => collectHandbooks(dir, options)).toThrow(/UX rules/);
    writeFileSync(file, '```md\n# Example\n```\n# Real title\n\n**UX-1 — Focus.** Placeholder [Ports](ports/).');
    const page = collectHandbooks(dir, options).docs.find((doc) => doc.path === 'handbooks/ux-baseline.md');
    expect(page?.title).toBe('Real title');
    expect(page?.html).toContain('&lt;img');
    expect(page?.html).not.toContain('<img');
    expect(page?.html).toContain('#ports');
  });

  it('degrades cleanly without crashing or emitting empty pages when optional files are absent from a pinned tree', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hb-partial-'));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    mkdirSync(join(dir, 'handbooks'), { recursive: true });
    writeFileSync(join(dir, 'handbooks', 'VERSION'), 'v0.10\n');
    writeFileSync(
      join(dir, 'README.md'),
      [
        '# bankai-handbooks',
        '',
        '| Family | Where | Prefix |',
        '|---|---|---|',
        '| UX baseline | [`handbooks/ux-baseline.md`](handbooks/ux-baseline.md) | `UX-{n}` |',
        '| Missing family | [`handbooks/missing.md`](handbooks/missing.md) | `MS-{n}` |',
      ].join('\n'),
    );
    writeFileSync(join(dir, 'handbooks', 'ux-baseline.md'), '# UX Baseline\n\n**UX-1 — Focus visible.** Always show focus.\n');

    const result = collectHandbooks(dir, {
      repoUrl: 'https://github.com/zheref/bankai-handbooks',
      ref: 'v0.10.0',
      commit: 'a'.repeat(40),
      readAt: '2026-12-04',
    });

    expect(result.docs.map((d) => d.path)).toEqual(['handbooks/ux-baseline.md']);
    expect(result.missingFiles.map((m) => m.path)).toEqual(
      expect.arrayContaining(['handbooks/missing.md', 'handbooks/stack-matrix.md', 'handbooks/ports/INDEX.md', 'MIGRATION.md', 'docs/PUBLIC-REDACTION.md']),
    );
    expect(result.stackMatrix.available).toBe(false);
    expect(result.ports.available).toBe(false);
    expect(result.metaDocs.every((m) => !m.available)).toBe(true);
    expect(result.referenceStacks.every((s) => !s.available)).toBe(true);
  });

  it('reports missing expected stack files, missing rules/ directory, and manifest-listed port pairs absent from disk', () => {
    const dir = mkdtempSync(join(tmpdir(), 'hb-partial-stack-'));
    onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
    mkdirSync(join(dir, 'handbooks/stacks/swiftui-tca-uzf-v2'), { recursive: true });
    mkdirSync(join(dir, 'handbooks/ports'), { recursive: true });
    writeFileSync(join(dir, 'handbooks/VERSION'), 'v0.12\n');
    writeFileSync(
      join(dir, 'README.md'),
      '| Family | Where | Prefix |\n|---|---|---|\n| UX baseline | [`handbooks/ux-baseline.md`](handbooks/ux-baseline.md) | `UX-{n}` |\n',
    );
    writeFileSync(join(dir, 'handbooks/ux-baseline.md'), '# UX Baseline\n\n**UX-1 — Focus visible.** Always show focus.\n');
    // Stack directory exists with README.md, but lacks architecture.md and rules/
    writeFileSync(join(dir, 'handbooks/stacks/swiftui-tca-uzf-v2/README.md'), '# SwiftUI README\n');
    // ports/INDEX.md lists a pair file that is missing on disk
    writeFileSync(
      join(dir, 'handbooks/ports/INDEX.md'),
      '# Port rulings — INDEX\n\n| From | To | File | Rulings | Last ruling |\n|---|---|---|---|---|\n| `swiftui-tca-uzf-v2` | `compose-uzf-v2` | [`swiftui-tca-uzf-v2--compose-uzf-v2.md`](swiftui-tca-uzf-v2--compose-uzf-v2.md) | 0 | — |\n',
    );

    const result = collectHandbooks(dir, {
      repoUrl: 'https://github.com/zheref/bankai-handbooks',
      ref: 'v0.12.0',
      commit: 'b'.repeat(40),
      readAt: '2026-12-04',
    });

    const missingPaths = result.missingFiles.map((m) => m.path);
    expect(missingPaths).toContain('handbooks/stacks/swiftui-tca-uzf-v2/architecture.md');
    expect(missingPaths).toContain('handbooks/stacks/swiftui-tca-uzf-v2/rules/');
    expect(missingPaths).toContain('handbooks/ports/swiftui-tca-uzf-v2--compose-uzf-v2.md');
    const swiftStack = result.referenceStacks.find((s) => s.id === 'swiftui-tca-uzf-v2');
    expect(swiftStack?.available).toBe(true);
    expect(swiftStack?.overviewFiles.map((f) => f?.name)).toEqual(['README.md']);
    expect(result.ports.pairs[0]).toMatchObject({ name: 'swiftui-tca-uzf-v2--compose-uzf-v2.md', available: false, slug: null });
  });
});

describe('markdown renderer (SEC-7 and accessibility)', () => {
  it('renders headings/TOC, focusable tables/code, strips HTML comments, escapes raw HTML and refuses javascript: URLs', () => {
    const md = [
      '<!-- internal comment -->',
      '# Top Title',
      '',
      '## First section',
      '',
      'Text with <script>alert(1)</script>, `SW-{n}`, [safe](https://example.com), [bad](javascript:alert(1)), [rel](01-next.md).',
      '',
      '| Col A | Col B |',
      '|---|---|',
      '| `x` | **bold** |',
      '',
      '```swift',
      'let x = "<tag>"',
      '```',
      '',
      '> Quoted note',
      '',
      '- item one',
      '- item two',
      '',
      '1. step one',
    ].join('\n');

    const out = renderMarkdown(md, {
      resolveLink: (href: string) => (href === '01-next.md' ? { href: '../01-next/', external: false } : null),
    });

    expect(out.title).toBe('Top Title');
    expect(out.toc).toEqual([{ id: 'first-section', title: 'First section' }]);
    expect(out.html).not.toContain('internal comment');
    expect(out.html).not.toContain('<script>');
    expect(out.html).toContain('&lt;script&gt;');
    expect(out.html).not.toContain('javascript:');
    expect(out.html).toContain('<a href="https://example.com/" rel="noopener">safe</a>');
    expect(out.html).toContain('<a href="../01-next/">rel</a>');
    expect(out.html).toContain('<div class="table-scroll" tabindex="0"><table>');
    expect(out.html).toContain('<pre tabindex="0"><code class="language-swift">');
    expect(out.html).toContain('<blockquote><p>Quoted note</p></blockquote>');
    expect(out.html).toContain('<ul><li>item one</li><li>item two</li></ul>');
    expect(out.html).toContain('<ol><li>step one</li></ol>');
    expect(renderMarkdown('Null\u0000byte').html).toContain('Nullbyte');
    expect(slugifyHeading('SW-4 — Foo_bar')).toBe('sw-4--foo_bar');
    expect(slugifyHeading('Guía  rápida')).toBe('guía--rápida');
    expect(renderMarkdown('```md\n# Code\n```\n# Real heading').title).toBe('Real heading');
    expect(renderMarkdown('## One\n## One-1\n## One').toc.map(({ id }) => id)).toEqual(['one', 'one-1', 'one-2']);
    expect(slugifyHeading('1. Hello `World`!')).toBe('1-hello-world');
    expect(docSlugForPath('handbooks/INDEX.md')).toBe('manifest');
    expect(docSlugForPath('handbooks/stacks/react-uzf-v1/rules/00-architecture-overview.md')).toBe('stacks/react-uzf-v1/rules/00-architecture-overview');
  });

  it('preserves emphasis across inline code and link tokens, and renders nested lists and indented fenced code blocks recursively', () => {
    const md = [
      '**SW-4 — `@MainActor` only at the [view](https://example.com) boundary.**',
      '',
      '- Parent item',
      '  - Nested bullet one',
      '  - Nested bullet two',
      '',
      '1. Run the capture step:',
      '',
      '   ```bash',
      '   echo "hello"',
      '',
      '   echo "world"',
      '   ```',
    ].join('\n');

    const out = renderMarkdown(md);
    expect(out.html).toContain('<strong>SW-4 — <code>@MainActor</code> only at the <a href="https://example.com/" rel="noopener">view</a> boundary.</strong>');
    expect(out.html).not.toContain('**SW-4');
    expect(out.html).toContain('<ul><li>Parent item\n<ul><li>Nested bullet one</li><li>Nested bullet two</li></ul></li></ul>');
    expect(out.html).toContain('<ol><li>Run the capture step:\n<pre tabindex="0"><code class="language-bash">echo &quot;hello&quot;\n\necho &quot;world&quot;</code></pre></li></ol>');
  });
});

describe('HandbooksReferencePage and HandbookDocPage templates', () => {
  const refData: HandbooksReferenceData = {
    handbooksReference: {
      version: hb.version,
      commit: hb.commit,
      readAt: hb.readAt,
      repoUrl: hb.repoUrl,
      sourceRef: hb.sourceRef,
      docCount: hb.docs.length,
      stacksJson: JSON.stringify(hb.referenceStacks),
      stackMatrixJson: JSON.stringify(hb.stackMatrix),
      portsJson: JSON.stringify(hb.ports),
      metaDocsJson: JSON.stringify(hb.metaDocs),
      missingFilesJson: JSON.stringify(hb.missingFiles),
    },
    allHandbookFamily: { nodes: hb.families },
  };

  it('renders all 13 rule families, all 4 stacks, stack matrix, 6 port pairs, MIGRATION and PUBLIC-REDACTION', () => {
    render(<HandbooksReferencePage {...({ data: refData } as unknown as Parameters<typeof HandbooksReferencePage>[0])} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Handbooks reference');
    expect(within(screen.getByTestId('reference-families')).getAllByRole('row')).toHaveLength(hb.families.length + 1);
    expect(screen.getByTestId('reference-stacks').querySelectorAll('[data-stack]')).toHaveLength(hb.referenceStacks.length);
    expect(screen.getByTestId('reference-stack-matrix')).toHaveTextContent('handbooks/stack-matrix.md');
    expect(screen.getByTestId('reference-ports')).toHaveTextContent('handbooks/ports/INDEX.md');
    expect(within(screen.getByTestId('reference-ports')).getAllByRole('row')).toHaveLength(hb.ports.pairs.length + 1);
  });

  it('links the Hatsu rulebooks to the separately collected plugin commit', () => {
    render(<HandbooksReferencePage {...({ data: refData } as unknown as Parameters<typeof HandbooksReferencePage>[0])} />);
    const hatsu = buildStaticData().allSourceRepo.nodes.find((source) => source.name === 'hatsu')!;
    const rulebooks = within(screen.getByTestId('reference-hatsu'));
    for (const file of ['ROSTER.md', 'WORKFLOW.md', 'PROCESS.md']) {
      expect(existsSync(join(repoDir('hatsu'), 'docs', file))).toBe(true);
      expect(rulebooks.getByRole('link', { name: `docs/${file}` })).toHaveAttribute('href', `https://github.com/zheref/hatsu/blob/${hatsu.commit}/docs/${file}`);
    }
    expect(screen.getByTestId('reference-meta')).toHaveTextContent('MIGRATION.md');
    expect(screen.getByTestId('reference-meta')).toHaveTextContent('docs/PUBLIC-REDACTION.md');
    expect(screen.queryByTestId('handbooks-missing-notice')).toBeNull();
  });

  it('displays a partial-pin notice when missingFiles is non-empty', () => {
    const partialData: HandbooksReferenceData = {
      ...refData,
      handbooksReference: {
        ...refData.handbooksReference,
        missingFilesJson: JSON.stringify([{ path: 'handbooks/ports/INDEX.md', category: 'ports', reason: 'Not in this pinned release yet' }]),
      },
    };
    render(<HandbooksReferencePage {...({ data: partialData } as unknown as Parameters<typeof HandbooksReferencePage>[0])} />);
    expect(screen.getByTestId('handbooks-missing-notice')).toHaveTextContent('handbooks/ports/INDEX.md');
  });

  it('renders an individual generated handbook rule page with breadcrumb, GitHub source link and body', () => {
    const sample = hb.docs.find((d) => d.path === 'handbooks/stacks/swiftui-tca-uzf-v2/rules/00-overview.md');
    expect(sample).toBeDefined();
    const docData: HandbookDocData = {
      handbookDoc: sample!,
      handbooksReference: { version: hb.version, commit: hb.commit, sourceRef: hb.sourceRef },
    };
    render(<HandbookDocPage {...({ data: docData } as unknown as Parameters<typeof HandbookDocPage>[0])} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(sample!.title);
    expect(screen.getByTestId('handbook-doc-breadcrumb')).toHaveTextContent('swiftui-tca-uzf-v2');
    expect(screen.getByRole('link', { name: 'View source on GitHub' })).toHaveAttribute('href', sample!.sourceUrl);
    expect(screen.getByTestId('handbook-doc-body').innerHTML.length).toBeGreaterThan(100);
  });
});
