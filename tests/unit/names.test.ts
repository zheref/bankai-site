import { readFileSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';
import names from '@/data/names.json';
import { hasPendingSourceKey, isPendingSourceEntry, validatePendingSourceRoster } from '../../scripts/sources/skill-docs.mjs';
import { generated } from '../helpers/generated';

type Hatsu = { skills: Array<{ name: string; inNamesMap: boolean; alias: string | null; description: string | null }>; agents: Array<{ name: string; inNamesMap: boolean; alias: string | null }>; skillCount: number; agentCount: number };
const hatsu = generated<Hatsu>('hatsu.json');
const pinnedAgents = (JSON.parse(readFileSync('.sources/hatsu/.claude-plugin/plugin.json', 'utf8')).agents as string[]).map((p) => basename(p, '.md'));
const pinnedSkills = readdirSync('.sources/hatsu/claude/skills', { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

describe('names.json covers the hatsu repository', () => {
  it('includes book and the full roster shipped with Hatsu 1.x', () => {
    expect(hatsu.skills).toContainEqual(expect.objectContaining({ name: 'book', inNamesMap: true }));
    expect(hatsu.skillCount).toBe(pinnedSkills.length);
    expect(hatsu.skillCount).toBeGreaterThanOrEqual(63);
  });
  it('lists every skill directory the repository ships (the collector refuses a build with one missing; this test checks CI)', () => {
    const missing = hatsu.skills.filter((s) => !(s.name in names.skills)).map((s) => s.name);
    expect(missing).toEqual([]);
  });
  it('lists every agent the plugin manifest declares', () => {
    const missing = hatsu.agents.filter((a) => !(a.name in names.agents)).map((a) => a.name);
    expect(missing).toEqual([]);
  });
  it('enforces stale entries and pendingSource in both directions against the pinned source (offline)', () => {
    const pinnedSkillSet = new Set(pinnedSkills);
    const pinnedAgentSet = new Set(pinnedAgents);
    expect(validatePendingSourceRoster(names.skills, pinnedSkills)).toEqual([]);
    expect(validatePendingSourceRoster(names.agents, pinnedAgents)).toEqual([]);
    for (const [k, v] of Object.entries(names.skills)) {
      if (hasPendingSourceKey(v)) {
        expect(isPendingSourceEntry(v), `${k} valid PR URL`).toBe(true);
        expect(pinnedSkillSet.has(k), `${k} marked pendingSource must be absent from pinned source`).toBe(false);
        expect(hatsu.skills.some((s) => s.name === k), `${k} must not appear in collected hatsu.json`).toBe(false);
      } else {
        expect(pinnedSkillSet.has(k), `${k} unmarked entry must exist in pinned source`).toBe(true);
      }
    }
    for (const k of pinnedSkills) {
      expect(hasPendingSourceKey((names.skills as Record<string, unknown>)[k]), `${k} is pinned and must not carry pendingSource`).toBe(false);
    }
    for (const [k, v] of Object.entries(names.agents)) {
      if (hasPendingSourceKey(v)) {
        expect(isPendingSourceEntry(v), `${k} valid PR URL`).toBe(true);
        expect(pinnedAgentSet.has(k), `${k} marked pendingSource must be absent from pinned source`).toBe(false);
        expect(hatsu.agents.some((a) => a.name === k), `${k} must not appear in collected hatsu.json`).toBe(false);
      } else {
        expect(pinnedAgentSet.has(k), `${k} unmarked entry must exist in pinned source`).toBe(true);
      }
    }
    for (const k of pinnedAgents) {
      expect(hasPendingSourceKey((names.agents as Record<string, unknown>)[k]), `${k} is pinned and must not carry pendingSource`).toBe(false);
    }
  });
  it('fails in both directions when pendingSource disagrees with the pinned source or uses an invalid URL', () => {
    const pr = 'https://github.com/zheref/hatsu/pull/650';
    expect(validatePendingSourceRoster({ live: { alias: 'Live' }, book: { alias: 'Book', pendingSource: pr } }, ['live'])).toEqual([]);
    expect(validatePendingSourceRoster({ book: { alias: 'Book', pendingSource: pr } }, ['book'])).toEqual([
      expect.stringContaining('present in the pinned source and must not carry pendingSource'),
    ]);
    expect(validatePendingSourceRoster({ stale: { alias: 'Stale' } }, ['live'])).toEqual([
      expect.stringContaining('absent from the pinned source without a valid pendingSource marker'),
    ]);
    expect(validatePendingSourceRoster({ bad: { alias: 'Bad', pendingSource: 'https://github.com/zheref/hatsu/issues/650' } }, [])).toEqual([
      expect.stringContaining('URL of one specific zheref/hatsu pull request'),
    ]);
  });
  it('assigns every skill entry a valid group', () => {
    const validGroups = new Set(Object.keys(names.groups));
    for (const [k, v] of Object.entries(names.skills)) {
      expect(validGroups.has(v.group), `${k} group`).toBe(true);
    }
    expect(names.skills.senkaimon.group).toBe('backlog');
  });
  it('gives every entry a plain alias and a one-line description', () => {
    for (const [k, v] of Object.entries({ ...names.skills, ...names.agents })) {
      expect(v.alias, k).toBeTruthy();
      expect(v.description, k).toBeTruthy();
      expect(v.description.length, k).toBeLessThan(220);
    }
  });
  it('keeps shibari as the code name while the musubi rename is only proposed', () => {
    expect(names.skills).toHaveProperty('shibari');
    expect(names.skills).not.toHaveProperty('musubi');
    expect(names.proposedRenames).toEqual([expect.objectContaining({ from: 'shibari', to: 'musubi', status: 'proposed' })]);
  });
  it('carries exactly the pinned character roster used by the commercial-page check', () => {
    expect(names.characterNames).toHaveLength(pinnedAgents.length);
    expect(new Set(names.characterNames)).toEqual(new Set(pinnedAgents));
  });
  it('matches the pinned source roster and its counts', () => {
    expect(hatsu.skills.map((s) => s.name).sort()).toEqual(pinnedSkills.sort());
    expect(hatsu.agents.map((a) => a.name).sort()).toEqual(pinnedAgents.sort());
    expect(hatsu.skillCount).toBe(pinnedSkills.length);
    expect(hatsu.agentCount).toBe(pinnedAgents.length);
  });
});
