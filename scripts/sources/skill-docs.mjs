/**
 * Build-time parser and loader for dedicated Hatsu skill reference pages.
 *
 * Extracts structural facts (title, nature, invocation block, referenced skills)
 * directly from each pinned SKILL.md under .sources/hatsu, and merges curated
 * per-skill guide data from src/data/skill-guides/*.json.
 */
import { existsSync, lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { codeBlocks, section } from './lib.mjs';

const PENDING_SOURCE_RE = /^https:\/\/github\.com\/zheref\/hatsu\/pull\/[1-9]\d*$/;
const SKILL_NAME_RE = /^[a-z0-9-]+$/;
const VALID_LANGS = new Set(['bash', 'json', 'text']);
const NATURES = ['Enhancer', 'Conjurer', 'Transmuter', 'Manipulator', 'Emitter', 'Specialist'];

/** True only for a valid lowercase kebab-case skill directory name. */
export function isValidSkillName(name) {
  return typeof name === 'string' && SKILL_NAME_RE.test(name);
}

/** True when an entry declares a pendingSource property (valid or not). */
export function hasPendingSourceKey(entry) {
  return Boolean(entry && typeof entry === 'object' && Object.hasOwn(entry, 'pendingSource'));
}

/** True only for an entry explicitly marked as waiting on an upstream Hatsu PR. */
export function isPendingSourceEntry(entry) {
  return Boolean(entry && typeof entry.pendingSource === 'string' && PENDING_SOURCE_RE.test(entry.pendingSource));
}

/**
 * Validate pendingSource markers offline in both directions against the pinned roster:
 * - A marked entry must hold one zheref/hatsu PR URL and MUST be absent from the pinned source.
 * - An entry present in the pinned source MUST NOT carry pendingSource.
 * - An unmarked entry absent from the pinned source is stale and rejected.
 */
export function validatePendingSourceRoster(entries, pinnedNames) {
  const pinned = new Set(pinnedNames);
  const errors = [];
  for (const [name, entry] of Object.entries(entries ?? {})) {
    const hasKey = hasPendingSourceKey(entry);
    const inPin = pinned.has(name);
    if (hasKey && !isPendingSourceEntry(entry)) {
      errors.push(`${name}: pendingSource must be the URL of one specific zheref/hatsu pull request`);
    }
    if (hasKey && inPin) {
      errors.push(`${name}: present in the pinned source and must not carry pendingSource`);
    }
    if (!hasKey && !inPin) {
      errors.push(`${name}: absent from the pinned source without a valid pendingSource marker`);
    }
  }
  return errors;
}

/** Extract all declared Kurapika work-mode natures from a SKILL.md Nature line. */
function extractNature(markdown) {
  const lineMatch = markdown.match(/^\*\*Nature:[^\n]+$/m);
  if (!lineMatch) return null;
  const line = lineMatch[0];
  const found = [];
  for (const m of line.matchAll(/\b(Enhancer|Conjurer|Transmuter|Manipulator|Emitter|Specialist)\b/g)) {
    if (!found.includes(m[1])) found.push(m[1]);
  }
  if (found.length > 0) return found.join(', ');
  const fallback = line.match(/^\*\*Nature:\s*([^*\n]+)/);
  return fallback ? fallback[1].replace(/\.$/, '').trim() : null;
}

/** Extract build-time facts from a pinned SKILL.md file. */
export function parseSkillMarkdown(markdown, skillName, knownSkillNames = []) {
  const known = new Set(knownSkillNames);
  const titleMatch = markdown.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : skillName;
  const nature = extractNature(markdown);
  const escapedName = skillName.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&');
  const nameRe = new RegExp(`(?:hatsu:|/)${escapedName}\\b`);

  const invSection = section(markdown, 'Invocation', 2);
  let invocationBlock = null;
  if (invSection) {
    const blocks = codeBlocks(invSection);
    const preferred = blocks.find((b) => nameRe.test(b.code));
    invocationBlock = (preferred ?? blocks[0])?.code ?? null;
  }
  if (!invocationBlock) {
    const blocks = codeBlocks(markdown);
    const preferred = blocks.find((b) => nameRe.test(b.code));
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
  const realDir = realpathSync(guidesDir);
  const guides = {};
  const files = readdirSync(guidesDir).filter((f) => f.endsWith('.json')).sort();
  for (const file of files) {
    const full = resolve(guidesDir, file);
    const stat = lstatSync(full);
    if (!stat.isFile() || stat.isSymbolicLink()) {
      throw new Error(`${file}: skill guide must be an ordinary in-tree file`);
    }
    const realFull = realpathSync(full);
    if (!realFull.startsWith(`${realDir}${sep}`)) {
      throw new Error(`${file}: resolves outside ${realDir}`);
    }
    const raw = JSON.parse(readFileSync(realFull, 'utf8'));
    const expectedName = file.replace(/\.json$/, '');
    if (!isValidSkillName(expectedName) || raw.name !== expectedName) {
      throw new Error(`${file}: name ${JSON.stringify(raw.name)} does not match filename ${expectedName}`);
    }
    if (!known.has(raw.name)) {
      throw new Error(`${file}: skill '${raw.name}' is not in the pinned hatsu source (pending skills cannot ship a page until pinned)`);
    }
    if (typeof raw.whenToUse !== 'string' || !raw.whenToUse.trim()) {
      throw new Error(`${file}: whenToUse must be a non-empty string`);
    }
    if (raw.invocation !== undefined && (typeof raw.invocation !== 'string' || !raw.invocation.trim())) {
      throw new Error(`${file}: invocation must be a non-empty string when provided`);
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
      if (ex.lang !== undefined && (typeof ex.lang !== 'string' || !VALID_LANGS.has(ex.lang))) {
        throw new Error(`${file}: unsupported example lang ${JSON.stringify(ex.lang)}`);
      }
      if (ex.output !== undefined && ex.output !== null && typeof ex.output !== 'string') {
        throw new Error(`${file}: example output must be a string when provided`);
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

export { NATURES };
