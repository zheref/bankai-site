import * as React from 'react';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { mockStaticQuery, buildStaticData } from '../helpers/staticQuery';
import { generated } from '../helpers/generated';
import { DocsDataContext, type DocsData, SkillCatalogue } from '@/features/docs/DocsComponents';
import { SkillDetailFragment, skillPath, skillCardAnchor, type SkillNode } from '@/features/docs/SkillDetailFragment';
import { DOCS_NAV } from '@/features/docs/DocsNav';
import SkillPage, { Head } from '@/templates/SkillPage';
import { isPendingSourceEntry, isValidSkillName, parseSkillMarkdown, loadSkillGuides, buildSkillDoc } from '../../scripts/sources/skill-docs.mjs';

const data = buildStaticData();
const hatsuSource = generated<{ repos: { hatsu: { dir: string; head: string; pinned: string } } }>('report.json').repos.hatsu;
const collectedHatsu = data.allSourceRepo.nodes.find((repo) => repo.name === 'hatsu')!.commit;
beforeAll(async () => { await mockStaticQuery(data); });
const Docs = ({ children }: { children: React.ReactNode }) => <DocsDataContext.Provider value={data as unknown as DocsData}>{children}</DocsDataContext.Provider>;

const FIRST_BATCH = ['en', 'direct', 'build', 'classify', 'cleanup', 'tenkai', 'getsuga', 'bakuryuha', 'okiro', 'kuchiyose'];
const PINNED_SKILLS = (data.allHatsuSkill.nodes as unknown as SkillNode[]).map(({ name }) => name);

describe('skill-docs build-time parser and validator', () => {
  it('accepts only explicit Hatsu PR URLs for pendingSource and valid kebab-case skill names', () => {
    expect(isPendingSourceEntry({ pendingSource: 'https://github.com/zheref/hatsu/pull/650' })).toBe(true);
    expect(isPendingSourceEntry({ pendingSource: 'https://github.com/zheref/hatsu/pull/0' })).toBe(false);
    expect(isPendingSourceEntry({ pendingSource: 'https://github.com/zheref/hatsu/issues/650' })).toBe(false);
    expect(isPendingSourceEntry({ pendingSource: 'soon' })).toBe(false);
    expect(isPendingSourceEntry({})).toBe(false);
    expect(isPendingSourceEntry(null)).toBe(false);
    expect(isValidSkillName('bakuryuha')).toBe(true);
    expect(isValidSkillName('kage-bunshin')).toBe(true);
    expect(isValidSkillName('../escape')).toBe(false);
    expect(isValidSkillName('UpperCase')).toBe(false);
  });

  it('extracts title, multi-nature summary, invocation block and referenced skills from SKILL.md', () => {
    const md = [
      '---',
      'name: demo',
      'description: Demo skill.',
      '---',
      '# Demo — a sample skill',
      '',
      '**Nature: Transmuter** for machinery, **Conjurer** for canon, **Enhancer** for product.',
      '',
      '## 1. Invocation',
      '',
      '```',
      'hatsu:demo [--flag]',
      '```',
      '',
      'Calls [`en`](../en/SKILL.md) and `hatsu:build`, ignores `hatsu:demo` and `hatsu:missing`.',
    ].join('\n');
    const parsed = parseSkillMarkdown(md, 'demo', ['demo', 'en', 'build']);
    expect(parsed.title).toBe('Demo — a sample skill');
    expect(parsed.nature).toBe('Transmuter, Conjurer, Enhancer');
    expect(parsed.invocationBlock).toBe('hatsu:demo [--flag]');
    expect(parsed.referencedSkills).toEqual(['build', 'en']);
  });

  it('falls back gracefully when a SKILL.md has no Invocation heading or nature line', () => {
    const md = '# Simple\n\n```\nhatsu:simple\n```\n';
    const parsed = parseSkillMarkdown(md, 'simple', ['simple']);
    expect(parsed.nature).toBeNull();
    expect(parsed.invocationBlock).toBe('hatsu:simple');
    const hl = (code: string, lang = 'bash') => `<pre class="shiki" data-lang="${lang}">${code}</pre>`;
    const doc = buildSkillDoc(parsed, {
      name: 'simple',
      whenToUse: 'Use for simple runs.',
      arguments: [],
      examples: [],
      noExampleNote: 'SKILL.md provides no worked examples.',
      relatedSkills: [{ name: 'en', reason: 'Related.' }],
    }, hl);
    expect(doc.invocationCode).toBe('hatsu:simple');
    expect(doc.noExampleNote).toBe('SKILL.md provides no worked examples.');
    expect(doc.limits).toEqual([]);
  });

  it('validates per-skill guide JSON files and refuses invalid or pending skills', () => {
    expect(loadSkillGuides(join(tmpdir(), 'nonexistent-skill-guides-dir'), ['en'])).toEqual({});
    const dir = mkdtempSync(join(tmpdir(), 'skill-guides-'));
    const valid = {
      name: 'en',
      whenToUse: 'Drive a PR to Ready.',
      arguments: [{ token: 'on <CODE>#<N>', required: false, description: 'Target PR.' }],
      examples: [{ title: 'Run en', command: 'hatsu:en on HA#41', outcome: 'Drives HA#41.', sourceRef: 'SKILL.md § 1' }],
      relatedSkills: [{ name: 'build', reason: 'Calls en.' }],
      limits: ['Never merges main.'],
    };
    writeFileSync(join(dir, 'en.json'), JSON.stringify(valid));
    expect(Object.keys(loadSkillGuides(dir, ['en', 'build']))).toEqual(['en']);

    expect(() => loadSkillGuides(dir, ['build'])).toThrow(/not in the pinned hatsu source/);

    const badDir = mkdtempSync(join(tmpdir(), 'skill-guides-bad-'));
    writeFileSync(join(badDir, 'en.json'), JSON.stringify({ ...valid, name: 'other' }));
    expect(() => loadSkillGuides(badDir, ['en', 'build'])).toThrow(/does not match filename/);

    const noWhenDir = mkdtempSync(join(tmpdir(), 'skill-guides-when-'));
    writeFileSync(join(noWhenDir, 'en.json'), JSON.stringify({ ...valid, whenToUse: '' }));
    expect(() => loadSkillGuides(noWhenDir, ['en', 'build'])).toThrow(/whenToUse/);

    const badArgDir = mkdtempSync(join(tmpdir(), 'skill-guides-arg-'));
    writeFileSync(join(badArgDir, 'en.json'), JSON.stringify({ ...valid, arguments: [{ token: 'x', required: 'no', description: 'y' }] }));
    expect(() => loadSkillGuides(badArgDir, ['en', 'build'])).toThrow(/invalid argument/);

    const noExDir = mkdtempSync(join(tmpdir(), 'skill-guides-ex-'));
    writeFileSync(join(noExDir, 'en.json'), JSON.stringify({ ...valid, examples: [] }));
    expect(() => loadSkillGuides(noExDir, ['en', 'build'])).toThrow(/noExampleNote/);

    const badExDir = mkdtempSync(join(tmpdir(), 'skill-guides-ex2-'));
    writeFileSync(join(badExDir, 'en.json'), JSON.stringify({ ...valid, examples: [{ title: 't', command: '', outcome: 'o', sourceRef: 's' }] }));
    expect(() => loadSkillGuides(badExDir, ['en', 'build'])).toThrow(/invalid example/);

    const badRelDir = mkdtempSync(join(tmpdir(), 'skill-guides-rel-'));
    writeFileSync(join(badRelDir, 'en.json'), JSON.stringify({ ...valid, relatedSkills: [{ name: 'unknown', reason: 'r' }] }));
    expect(() => loadSkillGuides(badRelDir, ['en', 'build'])).toThrow(/invalid relatedSkill/);

    const badLimitDir = mkdtempSync(join(tmpdir(), 'skill-guides-lim-'));
    writeFileSync(join(badLimitDir, 'en.json'), JSON.stringify({ ...valid, limits: [''] }));
    expect(() => loadSkillGuides(badLimitDir, ['en', 'build'])).toThrow(/limits/);
  });
});

describe('SkillCatalogue anchors and page links', () => {
  it('keeps #skill-<name> anchors for every pinned skill and links pinned cards to their dedicated pages', () => {
    expect(PINNED_SKILLS.length).toBeGreaterThanOrEqual(63);
    expect(PINNED_SKILLS).toEqual(expect.arrayContaining(FIRST_BATCH));
    const { container } = render(<Docs><SkillCatalogue /></Docs>);
    const skills = data.allHatsuSkill.nodes as unknown as SkillNode[];
    for (const skill of skills) {
      const card = container.querySelector(`#skill-${skill.name}`);
      expect(card, `#skill-${skill.name}`).not.toBeNull();
      const pin = data.allSourceRepo.nodes.find((repo) => repo.name === 'hatsu')!.commit;
      expect(card?.querySelector(`a[href*="/blob/${pin}/claude/skills/${skill.name}/SKILL.md"]`)).not.toBeNull();
    }
    for (const name of PINNED_SKILLS) {
      const link = screen.getByTestId(`skill-page-link-${name}`);
      expect(link).toHaveAttribute('href', skillPath(name));
    }
  });
});

describe('SkillDetailFragment and SkillPage', () => {
  const skills = data.allHatsuSkill.nodes as unknown as SkillNode[];
  const skillIndex = Object.fromEntries(skills.map((s) => [s.name, { alias: s.alias, hasPage: s.hasPage }]));

  it('renders every pinned skill page with arguments, worked examples, related links and guide anchor', () => {
    expect(hatsuSource.head).toBe(hatsuSource.pinned);
    expect(hatsuSource.head).toBe(collectedHatsu);
    for (const name of PINNED_SKILLS) {
      const skill = skills.find((s) => s.name === name)!;
      expect(skill.hasPage, name).toBe(true);
      const { unmount } = render(
        <Docs>
          <SkillDetailFragment skill={skill} sourceRef={collectedHatsu} skillIndex={skillIndex} />
        </Docs>,
      );
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(name);
      expect(screen.getByTestId('back-to-guide-top')).toHaveAttribute('href', skillCardAnchor(name));
      expect(screen.getByTestId('back-to-guide-bottom')).toHaveAttribute('href', skillCardAnchor(name));
      if (skill.skillDoc?.arguments.length) expect(screen.getByTestId('skill-arguments-table')).toBeInTheDocument();
      else expect(screen.getByText('This skill takes no arguments.')).toBeInTheDocument();
      expect(screen.getByTestId('skill-examples')).toBeInTheDocument();
      expect(screen.getByTestId('skill-limits').querySelectorAll('li').length).toBeGreaterThan(0);
      if (FIRST_BATCH.includes(name) || skill.skillDoc?.nature) expect(screen.getByTestId('skill-nature')).toBeInTheDocument();
      const path = `claude/skills/${name}/SKILL.md`;
      const source = readFileSync(join(hatsuSource.dir, path), 'utf8').split(/\r?\n/);
      expect(source[0]?.trim(), path).toBe('---');
      const closingLine = source.findIndex((line, index) => index > 0 && line.trim() === '---') + 1;
      expect(closingLine, path).toBeGreaterThan(1);
      const citations = within(screen.getByTestId('skill-examples')).getAllByRole('link');
      expect(citations).toHaveLength(skill.skillDoc!.examples.length);
      for (const link of citations) {
        const ref = link.textContent ?? '';
        const [file, line] = ref.split('#L');
        expect(file).toBe(path);
        expect(Number(line), ref).toBeGreaterThan(closingLine);
        expect(source[Number(line) - 1]?.trim(), ref).toBeTruthy();
        expect(link).toHaveAttribute('href', `https://github.com/zheref/hatsu/blob/${collectedHatsu}/${ref}`);
      }
      expect(screen.getByTestId('related-skills').querySelectorAll('a').length).toBeGreaterThan(0);
      unmount();
    }
    const buildSkill = skills.find((s) => s.name === 'build')!;
    expect(buildSkill.skillDoc?.nature).toBe('Transmuter, Conjurer, Enhancer');
  });

  it('links related skills directly to their pages', () => {
    const en = skills.find((s) => s.name === 'en')!;
    render(<Docs><SkillDetailFragment skill={en} sourceRef={collectedHatsu} skillIndex={skillIndex} /></Docs>);
    const related = screen.getByTestId('related-skills');
    expect(within(related).getByRole('link', { name: /cleanup/ })).toHaveAttribute('href', skillPath('cleanup'));
    expect(within(related).getByRole('link', { name: /mukai/ })).toHaveAttribute('href', skillPath('mukai'));
  });

  it('keeps a guide anchor when a related skill has no dedicated page', () => {
    const en = skills.find((skill) => skill.name === 'en')!;
    const partial = { ...skillIndex, mukai: { alias: 'Prepare a PR', hasPage: false } };
    render(<Docs><SkillDetailFragment skill={en} sourceRef={collectedHatsu} skillIndex={partial} /></Docs>);
    const links = within(screen.getByTestId('related-skills'));
    expect(links.getByRole('link', { name: /mukai/ })).toHaveAttribute('href', skillCardAnchor('mukai'));
  });

  it('handles no-argument, no-example, and no-workflow-metadata skills cleanly without empty dl', () => {
    const en = skills.find((s) => s.name === 'en')!;
    const synthetic: SkillNode = {
      ...en,
      stepsHtml: null,
      prerequisitesHtml: [],
      calledByHtml: null,
      skillDoc: {
        ...en.skillDoc!,
        arguments: [],
        examples: [],
        noExampleNote: 'The pinned SKILL.md does not include a worked example.',
        limits: [],
      },
    };
    const { container } = render(<Docs><SkillDetailFragment skill={synthetic} sourceRef={collectedHatsu} skillIndex={skillIndex} /></Docs>);
    expect(screen.getByText('This skill takes no arguments.')).toBeInTheDocument();
    expect(screen.getByTestId('skill-no-examples')).toHaveTextContent('does not include a worked example');
    expect(container.querySelector('#what-runs dl')).toBeNull();
  });

  it('throws if SkillDetailFragment receives a skill with no skillDoc', () => {
    const en = skills.find((s) => s.name === 'en')!;
    expect(() => render(<Docs><SkillDetailFragment skill={{ ...en, skillDoc: null }} sourceRef={collectedHatsu} skillIndex={skillIndex} /></Docs>)).toThrow(/missing skillDoc/);
  });

  it('renders SkillPage template with nav, TOC, and SEO Head', () => {
    const en = skills.find((s) => s.name === 'en')!;
    const pageData = {
      hatsuSkill: en,
      allHatsuSkill: { nodes: skills.map((s) => ({ name: s.name, alias: s.alias, hasPage: s.hasPage })) },
      allSourceRepo: data.allSourceRepo,
    };
    const props = { data: pageData } as unknown as Parameters<typeof SkillPage>[0];
    render(<SkillPage {...props} />);
    expect(screen.getByTestId('docs-nav').querySelectorAll('a')).toHaveLength(DOCS_NAV.length);
    expect(screen.getByRole('navigation', { name: 'On this page' })).toBeInTheDocument();
    expect(screen.getByTestId('skill-detail')).toHaveAttribute('data-skill-page', 'en');
    const hatsuCommit = (data.allSourceRepo.nodes as Array<{ name: string; commit: string }>).find((r) => r.name === 'hatsu')!.commit;
    expect(screen.getByRole('link', { name: 'claude/skills/en/SKILL.md' })).toHaveAttribute('href', expect.stringContaining(`/blob/${hatsuCommit}/claude/skills/en/SKILL.md`));
    const { container } = render(<>{Head(props as unknown as Parameters<typeof Head>[0])}</>);
    expect(container.querySelector('title')).toHaveTextContent('en (readiness watch)');
    expect(container.querySelector('link[rel="canonical"]')).toHaveAttribute('href', expect.stringContaining(skillPath('en')));
  });
});
