/**
 * Build-time parser and loader for dedicated Hatsu skill reference pages.
 *
 * Extracts structural facts (title, nature, invocation block, referenced skills)
 * directly from each pinned SKILL.md under .sources/hatsu, and merges curated
 * per-skill guide data from src/data/skill-guides/*.json.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { codeBlocks, section } from './lib.mjs';

const PENDING_SOURCE_RE = /^https:\/\/github\.com\/zheref\/hatsu\/pull\/\d+$/;

/** True only for an entry explicitly marked as waiting on an upstream Hatsu PR. */
export function isPendingSourceEntry(entry) {
  return Boolean(entry && typeof entry.pendingSource === 'string' && PENDING_SOURCE_RE.test(entry.pendingSource));
}

/** Extract build-time facts from a pinned SKILL.md file. */
export function parseSkillMarkdown(markdown, skillName, knownSkillNames = []) {
  const known = new Set(knownSkillNames);
  const titleMatch = markdown.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : skillName;

  const natureMatch = markdown.match(/^\*\*Nature:\s*([^\n]+?)\*\*/m);
  const nature = natureMatch ? natureMatch[1].replace(/\*\*$/g, '').replace(/\.$/, '').trim() : null;

  const invSection = section(markdown, 'Invocation', 2);
  let invocationBlock = null;
  if (invSection) {
    const blocks = codeBlocks(invSection);
    const preferred = blocks.find((b) => new RegExp(`(?:hatsu:|/)${skillName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`).test(b.code));
    invocationBlock = (preferred ?? blocks[0])?.code ?? null;
  }
  if (!invocationBlock) {
    const blocks = codeBlocks(markdown);
    const preferred = blocks.find((b) => new RegExp(`(?:hatsu:|/)${skillName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')}\\b`).test(b.code));
    invocationBlock = preferred?.code ?? null;
  }

  const refs = new Set();
  for (const m of markdown.matchAll(/\.\.\/([a-z0-9-]+)\/SKILL\.md/g)) {
    if (m[1] !== skillName && known.has(m[1])) refs.add(m[1]);
  }
  for (const m of markdown.matchAll(/\bhatsu:([a-z0-9-]+)/g)) {
    if (m[1] !== skillName && known.has(m[1])) refs.add(m[1]);
  }

  return { title, nature, invocationBlock, referencedSkills: [...refs].sort() };
}

/** Validate and load all per-skill guide JSON files under `guidesDir`. */
export function loadSkillGuides(guidesDir, knownSkillNames) {
  if (!existsSync(guidesDir)) return {};
  const known = new Set(knownSkillNames);
  const guides = {};
  const files = readdirSync(guidesDir).filter((f) => f.endsWith('.json')).sort();
  for (const file of files) {
    const full = resolve(guidesDir, file);
    const raw = JSON.parse(readFileSync(full, 'utf8'));
    const expectedName = file.replace(/\.json$/, '');
    if (raw.name !== expectedName) {
      throw new Error(`${file}: name ${JSON.stringify(raw.name)} does not match filename ${expectedName}`);
    }
    if (!known.has(raw.name)) {
      throw new Error(`${file}: skill '${raw.name}' is not in the pinned hatsu source (pending skills cannot ship a page until pinned)`);
    }
    if (typeof raw.whenToUse !== 'string' || !raw.whenToUse.trim()) {
      throw new Error(`${file}: whenToUse must be a non-empty string`);
    }
    if (!Array.isArray(raw.arguments)) {
      throw new Error(`${file}: arguments must be an array`);
    }
    for (const arg of raw.arguments) {
      if (typeof arg?.token !== 'string' || !arg.token.trim() || typeof arg.required !== 'boolean' || typeof arg.description !== 'string' || !arg.description.trim()) {
        throw new Error(`${file}: invalid argument entry ${JSON.stringify(arg)}`);
      }
    }
    if (!Array.isArray(raw.examples)) {
      throw new Error(`${file}: examples must be an array`);
    }
    if (raw.examples.length === 0 && (typeof raw.noExampleNote !== 'string' || !raw.noExampleNote.trim())) {
      throw new Error(`${file}: skills with no examples must provide a non-empty noExampleNote`);
    }
    for (const ex of raw.examples) {
      if (typeof ex?.title !== 'string' || !ex.title.trim() || typeof ex.command !== 'string' || !ex.command.trim() || typeof ex.outcome !== 'string' || !ex.outcome.trim() || typeof ex.sourceRef !== 'string' || !ex.sourceRef.trim()) {
        throw new Error(`${file}: invalid example entry ${JSON.stringify(ex)}`);
      }
    }
    if (!Array.isArray(raw.relatedSkills) || raw.relatedSkills.length === 0) {
      throw new Error(`${file}: relatedSkills must be a non-empty array`);
    }
    for (const rel of raw.relatedSkills) {
      if (typeof rel?.name !== 'string' || !known.has(rel.name) || rel.name === raw.name || typeof rel.reason !== 'string' || !rel.reason.trim()) {
        throw new Error(`${file}: invalid relatedSkill ${JSON.stringify(rel)}`);
      }
    }
    if (raw.limits !== undefined && (!Array.isArray(raw.limits) || raw.limits.some((l) => typeof l !== 'string' || !l.trim()))) {
      throw new Error(`${file}: limits must be an array of non-empty strings`);
    }
    guides[raw.name] = raw;
  }
  return guides;
}

/** Combine build-time SKILL.md facts with curated guide data and Shiki-highlighted HTML blocks. */
export function buildSkillDoc(parsed, guide, hl) {
  const invocationCode = guide.invocation ?? parsed.invocationBlock ?? `hatsu:${guide.name}`;
  return {
    title: parsed.title,
    nature: parsed.nature,
    whenToUse: guide.whenToUse,
    invocationCode,
    invocationHtml: hl(invocationCode, 'bash'),
    arguments: guide.arguments,
    examples: guide.examples.map((ex) => ({
      title: ex.title,
      command: ex.command,
      commandHtml: hl(ex.command, ex.lang ?? 'bash'),
      output: ex.output ?? null,
      outputHtml: ex.output ? hl(ex.output, 'text') : null,
      outcome: ex.outcome,
      sourceRef: ex.sourceRef,
    })),
    noExampleNote: guide.noExampleNote ?? null,
    relatedSkills: guide.relatedSkills,
    referencedSkills: parsed.referencedSkills,
    limits: guide.limits ?? [],
  };
}
