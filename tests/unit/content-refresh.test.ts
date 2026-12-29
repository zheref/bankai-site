import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, symlinkSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { missingNames, changedPages, changedSkillGuides, planNames } from '../../scripts/sources/content-plan.mjs';
import { allowedContent, validateBundle, apply } from '../../scripts/sources/content-bundle.mjs';

const plan = { missing: [{ kind: 'skills', name: 'new-skill' }], pages: [{ path: 'src/content/docs/concepts.mdx', repo: 'hatsu', url: 'https://github.com/zheref/hatsu/blob/abc/CHANGELOG.md', changelog: '- Changed the turn loop.' }] };
const names = { skills: {} };
const bundle = () => ({ version: 1, files: [
  { path: 'src/data/names.json', content: JSON.stringify({ skills: { 'new-skill': { alias: 'New skill', description: 'A complete description.' } } }) },
  { path: 'src/content/docs/concepts.mdx', content: '# Updated loop\n' },
], notes: [{ path: plan.pages[0]!.path, url: plan.pages[0]!.url, entry: '- Changed the turn loop.', reason: 'The loop changed.', changed: true }] });

describe('release content planning', () => {
  it('reports missing names and incomplete rows as data', () => {
    expect(missingNames({ skills: { known: { alias: 'Known', description: 'Complete' }, partial: { alias: 'Partial' } } }, [{ name: 'known' }, { name: 'partial' }, { name: 'new' }], [{ name: 'agent' }])).toEqual([
      { kind: 'skills', name: 'partial' }, { kind: 'skills', name: 'new' }, { kind: 'agents', name: 'agent' },
    ]);
  });
  it('admits base pendingSource entries while rejecting unmarked stale entries and untrusted pendingSource additions or mutations', () => {
    const map = {
      characterNames: ['agent'],
      skills: {
        known: { alias: 'Known', description: 'Complete' },
        book: { alias: 'Book', description: 'Pending skill.', pendingSource: 'https://github.com/zheref/hatsu/pull/650' },
        stale: { alias: 'Stale', description: 'Unmarked stale skill.' },
      },
      agents: { agent: { alias: 'Agent', description: 'Complete' } },
    };
    const result = planNames(map, [{ name: 'known' }], [{ name: 'agent' }]);
    expect(result.removed).toEqual([{ kind: 'skills', name: 'stale' }]);
    const cleanMap = { ...map, skills: { known: map.skills.known, book: map.skills.book } };
    const cleanPlan = planNames(cleanMap, [{ name: 'known' }], [{ name: 'agent' }]);
    expect(cleanPlan.removed).toEqual([]);
    expect(validateBundle({ version: 1, files: [], notes: [] }, { ...cleanPlan, pages: [] }, cleanMap).files).toEqual([]);

    const injected = { ...cleanMap, skills: { ...cleanMap.skills, sneaky: { alias: 'Sneaky', description: 'Injected.', pendingSource: 'https://github.com/zheref/hatsu/pull/999' } } };
    expect(() => validateBundle({ version: 1, files: [{ path: 'src/data/names.json', content: JSON.stringify(injected) }], notes: [] }, { ...cleanPlan, pages: [] }, cleanMap)).toThrow(/roster/);

    const mutated = { ...cleanMap, skills: { ...cleanMap.skills, book: { ...cleanMap.skills.book, description: 'Tampered.' } } };
    expect(() => validateBundle({ version: 1, files: [{ path: 'src/data/names.json', content: JSON.stringify(mutated) }], notes: [] }, { ...cleanPlan, pages: [] }, cleanMap)).toThrow(/roster/);

    // When book later lands in the pinned roster, stalePending flags it and validateBundle refuses a leftover pendingSource marker.
    const shippedPlan = planNames(cleanMap, [{ name: 'known' }, { name: 'book' }], [{ name: 'agent' }]);
    expect(shippedPlan.stalePending).toEqual([{ kind: 'skills', name: 'book' }]);
    expect(() => validateBundle({ version: 1, files: [], notes: [] }, { ...shippedPlan, pages: [] }, cleanMap)).toThrow(/pendingSource/);
    const stripped = { ...cleanMap, skills: { known: cleanMap.skills.known, book: { alias: 'Book', description: 'Pending skill.' } } };
    expect(validateBundle({ version: 1, files: [{ path: 'src/data/names.json', content: JSON.stringify(stripped) }], notes: [] }, { ...shippedPlan, pages: [] }, cleanMap).files).toHaveLength(1);
  });
  it('plans curated skill-guide review when an upstream SKILL.md changes with changelog evidence', () => {
    expect(changedSkillGuides('hatsu', ['claude/skills/okiro/SKILL.md'], '- Updated okiro options.')).toEqual([
      { path: 'src/data/skill-guides/okiro.json', skill: 'okiro', repo: 'hatsu', changelog: '- Updated okiro options.' },
    ]);
    expect(changedSkillGuides('hatsu', ['claude/skills/okiro/SKILL.md'], '')).toEqual([]);
    expect(changedSkillGuides('nen', ['claude/skills/okiro/SKILL.md'], '- Unrelated repo.')).toEqual([]);
    expect(changedSkillGuides('hatsu', ['claude/skills/not-yet-pinned/SKILL.md'], '- No guide file yet.')).toEqual([]);
  });
  it('does not spend authoring on machinery-only releases', () => {
    expect(changedPages('hatsu', ['scripts/internal.mts', '.claude-plugin/plugin.json'], '- Fix internal check.')).toEqual([]);
  });
  it('carries the changelog evidence beside impacted handwritten pages', () => {
    expect(changedPages('hatsu', ['claude/skills/ren/SKILL.md'], '- Changed loop.')).toEqual(['getting-started', 'hatsu-guide', 'concepts', 'tiers-and-phases'].map((page) => ({ path: `src/content/docs/${page}.mdx`, repo: 'hatsu', changelog: '- Changed loop.' })));
  });
});
describe('content artifact trust boundary', () => {
  it.each(['../escape', '/tmp/file', 'src/content/docs/../../workflow.yml', '.github/workflows/pwn.yml', 'src/content/docs/nested/file.mdx', 'src/content/docs/file.js', 'src/content/docs/file.mdx\0'])('rejects escape path %s', (path) => {
    expect(allowedContent(path)).toBe(false);
    const value = bundle(); value.files.push({ path, content: 'bad' });
    expect(() => validateBundle(value, plan, names)).toThrow(/forbidden/);
  });
  it('requires the missing name and a cited disposition for every page', () => {
    expect(() => validateBundle({ ...bundle(), files: [] }, plan, names)).toThrow(/content still missing/);
    expect(() => validateBundle({ ...bundle(), notes: [] }, plan, names)).toThrow(/review still missing/);
    const value = bundle(); value.notes[0]!.entry = 'Invented';
    expect(() => validateBundle(value, plan, names)).toThrow(/invalid or duplicate/);
  });
  it('rejects duplicate files, oversized content and binary data', () => {
    const value = bundle(); value.files.push(value.files[0]!);
    expect(() => validateBundle(value, plan, names)).toThrow(/duplicate/);
    expect(() => validateBundle({ ...bundle(), files: [{ path: 'src/data/names.json', content: 'x'.repeat(1024 * 1024 + 1) }] }, plan, names)).toThrow(/1 MiB/);
    expect(() => validateBundle({ ...bundle(), files: [{ path: 'src/data/names.json', content: '\0' }] }, plan, names)).toThrow(/binary/);
  });
  it('permits unchanged pages only with an evidenced explanation', () => {
    const value = bundle(); value.files.pop(); value.notes[0]!.changed = false;
    expect(validateBundle(value, plan, names)).toBe(value);
  });
  it('validates every destination before writing and refuses symlink escapes', () => {
    const root = mkdtempSync(join(tmpdir(), 'content-'));
    mkdirSync(join(root, 'src/data'), { recursive: true });
    mkdirSync(join(root, 'src/content/docs'), { recursive: true });
    writeFileSync(join(root, 'src/data/names.json'), JSON.stringify(names));
    const outside = join(root, 'outside'); writeFileSync(outside, 'untouched');
    symlinkSync(outside, join(root, plan.pages[0]!.path));
    expect(() => apply(root, bundle(), plan)).toThrow(/ordinary/);
    expect(JSON.parse(readFileSync(join(root, 'src/data/names.json'), 'utf8'))).toEqual(names);
    expect(readFileSync(outside, 'utf8')).toBe('untouched');
  });
  it('accepts a pin-only empty bundle without authoring', () => {
    expect(validateBundle({ version: 1, files: [], notes: [] }, { missing: [], pages: [] }, names).files).toEqual([]);
  });
});

describe('failed release attempts', () => {
  it('holds only the same base and pins, allowing repaired bases and newer releases', async () => {
    const { matchesAttempt } = await import('../../scripts/sources/failed-attempt.mjs');
    const sources = { repos: { hatsu: { ref: 'v1.0.0', commit: 'abc' } } };
    expect(matchesAttempt({ base: 'base\n', sources }, 'base', sources)).toBe(true);
    expect(matchesAttempt({ base: 'base', sources }, 'fixed-base', sources)).toBe(false);
    expect(matchesAttempt({ base: 'base', sources }, 'base', { repos: { hatsu: { ref: 'v1.1.0', commit: 'def' } } })).toBe(false);
  });
});

describe('real content fixtures', () => {
  it('plans a release from committed upstream trees and applies a packed content-only edit', async () => {
    const { execFileSync } = await import('node:child_process');
    const { planContent } = await import('../../scripts/sources/content-plan.mjs');
    const { pack } = await import('../../scripts/sources/content-bundle.mjs');
    const root = mkdtempSync(join(tmpdir(), 'release-plan-'));
    const upstream = join(root, '.sources/hatsu');
    for (const dir of ['src/data', 'src/content/docs', '.sources/hatsu/claude/skills/new-skill', '.sources/hatsu/claude/agents', '.sources/hatsu/.claude-plugin', '.sources/hatsu/claude/skills/ren']) mkdirSync(join(root, dir), { recursive: true });
    const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, encoding: 'utf8' }).trim();
    for (const dir of [root, upstream]) { git(dir, 'init', '-q'); git(dir, 'config', 'user.email', 'fixture@example.test'); git(dir, 'config', 'user.name', 'Fixture'); }
    writeFileSync(join(root, '.gitignore'), '.sources/\n');
    writeFileSync(join(root, 'src/data/names.json'), JSON.stringify(names));
    writeFileSync(join(root, plan.pages[0]!.path), '# Old loop\n');
    writeFileSync(join(root, 'src/content/docs/getting-started.mdx'), '# First request\n');
    writeFileSync(join(root, 'src/content/docs/hatsu-guide.mdx'), '# Preview\n');
    writeFileSync(join(root, 'src/content/docs/tiers-and-phases.mdx'), '# Resume\n');
    writeFileSync(join(upstream, '.claude-plugin/plugin.json'), '{"agents":["claude/agents/agent.md"]}');
    writeFileSync(join(upstream, 'claude/skills/new-skill/SKILL.md'), '---\ndescription: Skill purpose\n---\n');
    writeFileSync(join(upstream, 'claude/skills/ren/SKILL.md'), '---\ndescription: Loop\n---\nOld');
    writeFileSync(join(upstream, 'claude/agents/agent.md'), '---\ndescription: Agent purpose\n---\n');
    writeFileSync(join(upstream, 'CHANGELOG.md'), '# Changelog\n');
    git(upstream, 'add', '.'); git(upstream, 'commit', '-qm', 'old');
    const old = git(upstream, 'rev-parse', 'HEAD');
    writeFileSync(join(upstream, 'claude/skills/ren/SKILL.md'), '---\ndescription: Loop\n---\nNew');
    writeFileSync(join(upstream, 'CHANGELOG.md'), '# Changelog\n- Changed the turn loop.\n');
    git(upstream, 'add', '.'); git(upstream, 'commit', '-qm', 'new');
    const head = git(upstream, 'rev-parse', 'HEAD');
    const before = { repos: { hatsu: { commit: old } } };
    const after = { repos: { hatsu: { commit: head, ref: 'v1.0.0', url: 'https://github.com/example/hatsu' } } };
    const planned = planContent(before, after, { root });
    expect(planned.needed).toBe(true);
    expect(planned.missing).toHaveLength(3);
    expect(planned.pages.map((page) => page.path)).toEqual(['getting-started', 'hatsu-guide', 'concepts', 'tiers-and-phases'].map((page) => `src/content/docs/${page}.mdx`));
    expect(planned.releases[0]!.url).toContain(head);
    git(root, 'add', '.'); git(root, 'commit', '-qm', 'site');
    const map = { characterNames: ['agent'], skills: { 'new-skill': { alias: 'New', description: 'Purpose' }, ren: { alias: 'Loop', description: 'Loop purpose' } }, agents: { agent: { alias: 'Agent', description: 'Agent purpose' } } };
    writeFileSync(join(root, 'src/data/names.json'), JSON.stringify(map));
    writeFileSync(join(root, plan.pages[0]!.path), '# New loop\n');
    const notes = planned.pages.map((page) => ({ path: page.path, url: page.url, entry: '- Changed the turn loop.', changed: page.path.endsWith('/concepts.mdx'), reason: page.path.endsWith('/concepts.mdx') ? 'Updated loop.' : 'Page guidance remains correct.' }));
    const packed = pack(root, planned, notes);
    expect(packed.files).toHaveLength(2);
    git(root, 'restore', '.');
    apply(root, packed, planned);
    expect(readFileSync(join(root, plan.pages[0]!.path), 'utf8')).toBe('# New loop\n');
    expect(planContent(after, after, { root }).needed).toBe(false);
    writeFileSync(join(root, 'forbidden.txt'), 'escape');
    expect(() => pack(root, planned, notes)).toThrow(/forbidden path/);
    rmSync(join(upstream, 'claude/skills/new-skill'), { recursive: true });
    const removalOnly = planContent(after, after, { root });
    expect(removalOnly.needed).toBe(true);
    expect(removalOnly.missing).toEqual([]);
    expect(removalOnly.pages).toEqual([]);
    expect(removalOnly.removed).toEqual([{ kind: 'skills', name: 'new-skill' }]);
    expect(() => validateBundle({ version: 1, files: [], notes: [] }, removalOnly, map)).toThrow(/stale content/);
  });
});

describe('inert authored prose', () => {
  it('preserves trusted metadata, components and links while allowing prose updates', async () => {
    const { validateProse } = await import('../../scripts/sources/content-bundle.mjs');
    const before = '---\ntitle: Concepts\n---\n\n<SourceStamp />\n\nOld prose with `nen schema check --repo <path>`.\n\n[More](/docs/configuration/)\n';
    expect(() => validateProse(before, before.replace('Old prose', 'Updated prose'))).not.toThrow();
    for (const replacement of ['{process.exit(0)}', '<script />', 'import fs from "node:fs"', 'export const x = 1', '```js\ncode\n```', '~~~js\ncode\n~~~', '\\{escape}', 'unclosed `code', '[bad](javascript:alert)', '\tindented', '`{expression}`']) {
      expect(() => validateProse(before, before.replace('Old prose', replacement))).toThrow();
    }
    expect(() => validateProse(before, before.replace('title: Concepts', 'title: Other'))).toThrow(/frontmatter/);
    expect(() => validateProse(before, before.replace('<SourceStamp />', '<NenPin />'))).toThrow(/components/);
    expect(() => validateProse(before, before.replace('\n\n<SourceStamp', '\ntext\n<SourceStamp'))).toThrow(/boundaries/);
  });
  it('admits the literal kido invocation without admitting arbitrary tags inside code', async () => {
    const { validateProse } = await import('../../scripts/sources/content-bundle.mjs');
    const prose = 'Use `hatsu:kido <from> to <to> [ruling <text>]`.\n';
    expect(() => validateProse(prose, prose.replace('Use', 'Invoke'))).not.toThrow();
    for (const unsafe of [prose.replace('<text>', '<script>'), prose.replace('<from>', '<from onclick="bad">'), `${prose}<script />\n`]) {
      expect(() => validateProse(prose, unsafe)).toThrow(/JSX or HTML/);
    }
  });
  it('accepts every current handwritten page unchanged under the restricted grammar', async () => {
    const { readdirSync } = await import('node:fs');
    const { validateProse } = await import('../../scripts/sources/content-bundle.mjs');
    // Changelog is generated-only and never a planned authored page.
    const { statSync } = await import('node:fs');
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      return statSync(full).isDirectory() ? walk(full) : [full];
    });
    for (const file of walk('src/content/docs').filter((p) => p.endsWith('.mdx') && !p.endsWith('changelog.mdx'))) {
      const text = readFileSync(file, 'utf8');
      expect(() => validateProse(text, text), file).not.toThrow();
    }
  });
  it('reconstructs only changed content in a fresh checkout and refuses deleted or executable pages', async () => {
    const { cpSync, rmSync } = await import('node:fs');
    const { collectAuthored } = await import('../../scripts/sources/content-bundle.mjs');
    const root = mkdtempSync(join(tmpdir(), 'content-base-'));
    const author = mkdtempSync(join(tmpdir(), 'content-author-'));
    mkdirSync(join(root, 'src/data'), { recursive: true });
    mkdirSync(join(root, 'src/content/docs'), { recursive: true });
    writeFileSync(join(root, 'src/data/names.json'), JSON.stringify(names));
    writeFileSync(join(root, plan.pages[0]!.path), '# Old loop\n');
    cpSync(join(root, 'src'), join(author, 'src'), { recursive: true });
    const value = bundle();
    for (const file of value.files) writeFileSync(join(author, file.path), file.content);
    writeFileSync(join(author, 'release-content-notes.json'), JSON.stringify(value.notes));
    expect(collectAuthored(root, author, plan)).toEqual(value);
    apply(root, collectAuthored(root, author, plan), plan);
    expect(readFileSync(join(root, plan.pages[0]!.path), 'utf8')).toBe('# Updated loop\n');
    writeFileSync(join(author, plan.pages[0]!.path), '{process.exit(0)}');
    expect(() => collectAuthored(root, author, plan)).toThrow(/MDX/);
    rmSync(join(author, plan.pages[0]!.path));
    expect(() => collectAuthored(root, author, plan)).toThrow();
  });
});

describe('release impact regressions', () => {
  it('reviews handwritten warmup and CI claims when their governing skills change', () => {
    expect(changedPages('hatsu', ['claude/skills/breath/SKILL.md'], '- Warmup changed.').map((p) => p.path)).toContain('src/content/docs/concepts.mdx');
    expect(changedPages('hatsu', ['claude/skills/kuchiyose/SKILL.md'], '- CI installation changed.').map((p) => p.path)).toContain('src/content/docs/tiers-and-phases.mdx');
  });
  it.each(['ren', 'aka', 'mukai', 'en'])('reviews first-request and concepts claims when %s changes', (skill) => {
    expect(changedPages('hatsu', [`claude/skills/${skill}/SKILL.md`], '- Turn changed.').map((p) => p.path)).toEqual(expect.arrayContaining(['src/content/docs/getting-started.mdx', 'src/content/docs/concepts.mdx']));
  });
  it.each([
    ['hatsu-guide.mdx', ['kido', 'ao', 'byakugan', 'cleanup', 'hanten', 'spiritual-message', 'direct', 'great-hiker', 'amaterasu', 'ren', 'shibari']],
    ['tiers-and-phases.mdx', ['en', 'futon', 'kazaana', 'kamui', 'hiraishin', 'getsuga', 'ren', 'rikugan', 'mugetsu']],
    ['getting-started.mdx', ['kido']],
    ['concepts.mdx', ['futon', 'kazaana']],
  ] as const)('reviews %s when a newly documented skill changes', (page, skills) => {
    for (const skill of skills) {
      const paths = [`claude/skills/${skill}/SKILL.md`];
      expect(changedPages('hatsu', paths, '- Released behaviour changed.').map((p) => p.path), skill).toContain(`src/content/docs/${page}`);
      expect(changedPages('hatsu', paths, ''), 'no release note means no authored impact').toEqual([]);
    }
  });
  it.each(['templates/pr-delivery.md', 'docs/config/ports.md', 'nen/contract.json'])('reviews the guide when its non-skill source %s changes', (path) => {
    expect(changedPages('hatsu', [path], '- Release changed.').map((p) => p.path)).toContain('src/content/docs/hatsu-guide.mdx');
  });
  it('plans removed entries and rejects stale names or incomplete character rosters', () => {
    const old = { skills: { retired: { alias: 'Retired', description: 'Old' } }, agents: { retiredAgent: { alias: 'Old', description: 'Old' } }, characterNames: ['retiredAgent'] };
    const delta = planNames(old, [], [{ name: 'newAgent' }]);
    expect(delta.removed).toEqual([{ kind: 'skills', name: 'retired' }, { kind: 'agents', name: 'retiredAgent' }]);
    expect(delta.characterNamesChanged).toBe(true);
    const planned = { ...delta, pages: [] };
    const changed: { skills: Record<string, unknown>; agents: Record<string, unknown>; characterNames: string[] } = { ...old, agents: { newAgent: { alias: 'New', description: 'New agent' } } };
    const artifact = (map: unknown) => ({ version: 1, files: [{ path: 'src/data/names.json', content: JSON.stringify(map) }], notes: [] });
    expect(() => validateBundle(artifact(changed), planned, old)).toThrow(/stale content/);
    changed.skills = {};
    expect(() => validateBundle(artifact(changed), planned, old)).toThrow(/characterNames/);
    changed.characterNames = ['newAgent'];
    expect(() => validateBundle(artifact(changed), planned, old)).not.toThrow();
    expect(() => validateBundle(artifact({ ...changed, agents: { ...changed.agents, extra: {} } }), planned, old)).toThrow(/pinned agents roster/);
    expect(() => validateBundle(artifact({ ...changed, characterNames: ['newAgent', 'newAgent'] }), planned, old)).toThrow(/characterNames/);
    expect(planNames(changed, [], [{ name: 'newAgent' }]).characterNamesChanged).toBe(false);
  });
  it('skips authoring for generated handbook title changes', () => {
    expect(changedPages('handbooks', ['handbooks/ux-baseline.md', 'CHANGELOG.md'], '- Corrected a typo in the generated UX-1 title.')).toEqual([]);
  });
  it('renders changed and unchanged page evidence and pin-only output', async () => {
    const { contentNotes } = await import('../../scripts/sources/content-notes.mjs');
    expect(contentNotes(bundle())).toContain('updated');
    const unchanged = bundle(); unchanged.notes[0]!.changed = false; unchanged.files = [];
    expect(contentNotes(unchanged)).toContain('reviewed, unchanged');
    expect(contentNotes(unchanged)).toContain('only the pin commit');
  });
});

describe('attempt history outcomes', () => {
  it.each([true, false])('projects full run pages without losing older attempts (matching pins: %s)', async (matching) => {
    const { failedAttempt } = await import('../../scripts/sources/failed-attempt.mjs');
    const pages: number[] = [];
    const messages: string[] = [];
    const run = (exe: string, args: string[]) => {
      if (exe === 'git') return 'base\n';
      if (args[0] === 'run') {
        const dir = args[args.indexOf('--dir') + 1]!;
        writeFileSync(join(dir, 'base.txt'), 'base\n');
        const sources = JSON.parse(readFileSync('sources.json', 'utf8'));
        if (!matching) sources.repos.hatsu.commit = 'older-release';
        writeFileSync(join(dir, 'sources.json'), JSON.stringify(sources));
        return '';
      }
      const url = args[1]!;
      if (url.includes('/workflows/')) {
        // The child must filter before execFileSync buffers stdout, not after JSON.parse.
        expect(args.slice(2)).toEqual(['--jq', '{workflow_runs: [.workflow_runs[] | {id, conclusion, html_url}]}']);
        const page = Number(new URL(`https://api.github.com/${url}`).searchParams.get('page'));
        pages.push(page);
        // A full successful page must not hide a retained failed attempt on the next page.
        return JSON.stringify({ workflow_runs: page === 1
          ? Array.from({ length: 100 }, (_, id) => ({ id, conclusion: 'success', html_url: `https://example.test/run/${id}` }))
          : [{ id: 101, conclusion: 'failure', html_url: 'https://example.test/run/101' }] });
      }
      if (url.includes('/jobs')) return JSON.stringify({ jobs: [{ name: 'author', conclusion: 'failure' }] });
      return JSON.stringify({ artifacts: [{ name: 'prepared-sources', expired: false }] });
    };
    expect(failedAttempt({ env: { GITHUB_REPOSITORY: 'owner/site', GITHUB_RUN_ID: '102' }, run, log: (s: string) => messages.push(s) })).toBe(matching);
    expect(pages).toEqual([1, 2]);
    expect(messages).toHaveLength(matching ? 1 : 0);
    if (matching) expect(messages[0]).toContain('https://example.test/run/101');
  });
  it.each(['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure'])('holds %s attempts using the original plan artifact', async (conclusion) => {
    const { failedAttempt } = await import('../../scripts/sources/failed-attempt.mjs');
    const run = (_exe: string, args: string[]) => {
      if (args[0] === 'rev-parse') return 'base\n';
      if (args[0] === 'run') {
        const dir = args[args.indexOf('--dir') + 1]!;
        writeFileSync(join(dir, 'base.txt'), 'base\n');
        writeFileSync(join(dir, 'sources.json'), readFileSync('sources.json'));
        return '';
      }
      const url = args[1]!;
      if (url.includes('/workflows/')) { expect(url).toContain('status=completed'); return JSON.stringify({ workflow_runs: [{ id: 1, conclusion, html_url: 'https://example.test/run/1' }] }); }
      if (url.includes('/jobs')) return JSON.stringify({ jobs: [{ name: conclusion === 'failure' ? 'land' : 'author', conclusion }] });
      return JSON.stringify({ artifacts: [{ name: 'prepared-sources', expired: false }] });
    };
    const messages: string[] = [];
    expect(failedAttempt({ env: { GITHUB_REPOSITORY: 'owner/site', GITHUB_RUN_ID: '2' }, run, log: (s: string) => messages.push(s) })).toBe(true);
    expect(messages[0]).toContain('workflow_dispatch');
  });
  it('ignores successful, current, unstarted and expired attempts; fails closed on unread history', async () => {
    const { failedAttempt } = await import('../../scripts/sources/failed-attempt.mjs');
    const env = { GITHUB_REPOSITORY: 'owner/site', GITHUB_RUN_ID: '2' };
    const run = (_exe: string, args: string[]) => {
      if (args[0] === 'rev-parse') return 'base';
      if (args[1]!.includes('/workflows/')) return JSON.stringify({ workflow_runs: [{ id: 1, conclusion: 'success' }, { id: 2 }, { id: 3 }, { id: 4 }] });
      if (args[1]!.includes('/jobs')) return JSON.stringify({ jobs: [{ name: args[1]!.includes('/3/') ? 'detect' : 'prove', conclusion: 'failure' }] });
      return JSON.stringify({ artifacts: [{ name: 'prepared-sources', expired: true }] });
    };
    expect(failedAttempt({ env, run })).toBe(false);
    expect(() => failedAttempt({ env: {}, run })).toThrow(/GITHUB_REPOSITORY/);
    expect(() => failedAttempt({ env, run: () => { throw new Error('offline'); } })).toThrow(/offline/);
  });
});
