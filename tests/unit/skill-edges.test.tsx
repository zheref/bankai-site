import * as React from 'react';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import { onTestFinished } from 'vitest';
import { buildStaticData } from '../helpers/staticQuery';
import { DocsDataContext, type DocsData, SkillCatalogue } from '@/features/docs/DocsComponents';
import { SkillDetailFragment, type SkillNode } from '@/features/docs/SkillDetailFragment';
import { parseSkillMarkdown, loadSkillGuides, buildSkillDoc, validatePendingSourceRoster } from '../../scripts/sources/skill-docs.mjs';

const data = buildStaticData();
const example = { title: 'Look up a rule', command: 'hatsu:book HR-122', outcome: 'Returns the rule', sourceRef: 'claude/skills/book/SKILL.md#L19' };
const guide = {
  name: 'book', whenToUse: 'Find a rule.', arguments: [], examples: [example],
  relatedSkills: [{ name: 'en', reason: 'Check readiness.' }],
};
function scratch() {
  const dir = mkdtempSync(join(tmpdir(), 'guide-input-'));
  onTestFinished(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

describe('source guide validation', () => {
  it.each([
    [{ invocation: ' ' }, /invocation/],
    [{ arguments: null }, /arguments/],
    [{ examples: null }, /examples/],
    [{ examples: [{ ...example, lang: 'html' }] }, /unsupported example lang/],
    [{ examples: [{ ...example, output: 42 }] }, /example output/],
    [{ relatedSkills: [] }, /relatedSkills/],
  ] as const)('rejects malformed fields in %o', (invalid, message) => {
    const dir = scratch();
    writeFileSync(join(dir, 'book.json'), JSON.stringify({ ...guide, ...invalid }));
    expect(() => loadSkillGuides(dir, ['book', 'en'])).toThrow(message);
  });

  it('rejects even a symlink pointing to a valid guide', () => {
    const dir = scratch();
    writeFileSync(join(dir, 'source'), JSON.stringify(guide));
    symlinkSync('source', join(dir, 'book.json'));
    expect(() => loadSkillGuides(dir, ['book', 'en'])).toThrow(/ordinary in-tree file/);
  });

  it('accepts plain examples and a missing optional roster', () => {
    const dir = scratch();
    const examples = [{ ...example, lang: 'text', output: 'Rule text' }];
    writeFileSync(join(dir, 'book.json'), JSON.stringify({ ...guide, examples }));
    expect(loadSkillGuides(dir, ['book', 'en'])).toMatchObject({ book: { examples } });
    expect(validatePendingSourceRoster(undefined, [])).toEqual([]);
  });

  it('uses the first invocation example when a skill has no named command block', () => {
    const text = '**Nature: Advisory.**\n\n## Invocation\n\n```text\nFind the rule\n```';
    const parsed = parseSkillMarkdown(text, 'book');
    expect(parsed.title).toBe('book');
    expect(parsed.nature).toBe('Advisory');
    expect(parsed.invocationBlock).toBe('Find the rule');
    const fallback = parseSkillMarkdown('## Invocation\nNo command is shown.', 'book');
    const doc = buildSkillDoc(fallback, guide, (code: string) => code);
    expect(doc.invocationCode).toBe('hatsu:book');
    expect(doc.examples[0]?.commandHtml).toBe(example.command);
  });
});

describe('incomplete skill metadata', () => {
  it('retains available prerequisites without inventing a source link or workflow details', () => {
    const en = (data.allHatsuSkill.nodes as unknown as SkillNode[]).find((s) => s.name === 'en')!;
    const skill = {
      ...en, alias: null, group: null, path: null, gate: null, meaningHtml: null,
      description: null, frontmatterDescription: null, stepsHtml: null, calledByHtml: null,
      prerequisitesHtml: ['An open pull request'], skillDoc: { ...en.skillDoc!, nature: null },
    };
    const { container } = render(
      <DocsDataContext.Provider value={data as unknown as DocsData}>
        <SkillDetailFragment skill={skill} sourceRef="fixture-ref" skillIndex={{}} />
      </DocsDataContext.Provider>,
    );
    expect(screen.getByText('An open pull request')).toBeInTheDocument();
    expect(screen.queryByTestId('skill-nature')).toBeNull();
    expect(container.querySelector('a[href*="/blob/"]')).toBeNull();
    expect(within(screen.getByTestId('related-skills')).getByRole('link', { name: 'mukai' })).toHaveAttribute('href', '/docs/hatsu-guide/#skill-mukai');
  });

  it('refuses to link a catalogue without the collected Hatsu commit', () => {
    const fixture = { ...data, allSourceRepo: { nodes: [] } };
    expect(() => render(<DocsDataContext.Provider value={fixture as unknown as DocsData}><SkillCatalogue /></DocsDataContext.Provider>)).toThrow(/collected Hatsu commit/);
  });
});

it('links a section citation to the original file and preserves an unfamiliar skill group', () => {
  const en = (data.allHatsuSkill.nodes as unknown as SkillNode[]).find((s) => s.name === 'en')!;
  const section = 'claude/skills/en/SKILL.md § 1';
  const skill = {
    ...en, group: 'New group',
    skillDoc: { ...en.skillDoc!, examples: [{ ...en.skillDoc!.examples[0]!, sourceRef: section }] },
  };
  render(
    <DocsDataContext.Provider value={data as unknown as DocsData}>
      <SkillDetailFragment skill={skill} sourceRef="fixture-ref" skillIndex={{}} />
    </DocsDataContext.Provider>,
  );
  expect(screen.getByText('New group')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: section })).toHaveAttribute('href', 'https://github.com/zheref/hatsu/blob/fixture-ref/claude/skills/en/SKILL.md');
});
