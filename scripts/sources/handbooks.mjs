/**
 * Collect the full Bankai-Handbooks reference from a pinned checkout:
 * - all 13 rule families (from README.md),
 * - per-stack rule indexes (swiftui-tca-uzf-v2, compose-uzf-v2, react-uzf-v1, bankai-machinery, plus any future stack),
 * - the stack matrix (handbooks/stack-matrix.md),
 * - the port rulings manifest (handbooks/ports/INDEX.md) and all directed pair files,
 * - governance/provenance meta docs (MIGRATION.md, docs/PUBLIC-REDACTION.md, handbooks/INDEX.md, handbooks/README.md).
 *
 * Degrade behaviour: if an expected file or directory is absent from the pinned
 * checkout, the collector does not crash and never emits an empty page. Instead
 * it records the missing path in `missingFiles` and marks the index entry
 * `available: false` so the reference index can display a clear note until the
 * next release repin lands.
 */
import { existsSync, readdirSync } from 'node:fs';
import { resolve, posix } from 'node:path';
import { read, tables, strip, section } from './lib.mjs';
import { renderMarkdown } from './markdown.mjs';

export const HANDBOOKS_REFERENCE_BASE = '/docs/handbooks/reference';

const CANONICAL_STACK_ORDER = [
  'swiftui-tca-uzf-v2',
  'compose-uzf-v2',
  'react-uzf-v1',
  'bankai-machinery',
];

const STACK_META = {
  'swiftui-tca-uzf-v2': { label: 'SwiftUI + TCA stack', prefix: 'SW-{n}', expectedFiles: ['architecture.md', 'README.md'], hasRulesDir: true },
  'compose-uzf-v2': { label: 'Jetpack Compose stack', prefix: 'KT-{n}', expectedFiles: ['architecture.md', 'README.md'], hasRulesDir: true },
  'react-uzf-v1': { label: 'React + Redux Toolkit stack', prefix: 'RC-{n}', expectedFiles: ['architecture.md'], hasRulesDir: true },
  'bankai-machinery': { label: 'Bankai machinery (self-review)', prefix: 'BC-{n}', expectedFiles: ['architecture.md', 'README.md'], hasRulesDir: false },
};

const META_DOCS = [
  { path: 'MIGRATION.md', fallbackTitle: 'Migration & provenance', description: 'Where the canon came from, what was renamed, reconciled, and left behind.' },
  { path: 'docs/PUBLIC-REDACTION.md', fallbackTitle: 'Public redaction policy', description: 'Placeholder legend and redaction rules keeping private repository names out of public canon.' },
  { path: 'handbooks/INDEX.md', fallbackTitle: 'Handbooks manifest (INDEX)', description: 'Which handbooks load for every repo, per scenario, and for port rulings.' },
  { path: 'handbooks/README.md', fallbackTitle: 'Handbooks overview', description: 'How canon reaches a consumer repository through pinned, per-surface mirrors.' },
];

const MISSING_REASON = 'Not in this pinned release yet';

/** Deterministic site slug (under /docs/handbooks/reference/) from a handbooks repo relative path. */
export function docSlugForPath(relPath) {
  const norm = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (norm === 'handbooks/INDEX.md') return 'manifest';
  if (norm === 'handbooks/README.md') return 'overview';
  return norm
    .replace(/^handbooks\//, '')
    .replace(/\.md$/i, '')
    .toLowerCase();
}

function readOptional(dir, rel) {
  const full = resolve(dir, rel);
  if (!existsSync(full)) return null;
  return read(dir, rel);
}

function listMarkdownFiles(dir, relDir) {
  const full = resolve(dir, relDir);
  if (!existsSync(full)) return [];
  return readdirSync(full, { withFileTypes: true })
    .filter((d) => d.isFile() && d.name.endsWith('.md'))
    .map((d) => posix.join(relDir, d.name))
    .sort((a, b) => a.localeCompare(b));
}

function listSubdirectories(dir, relDir) {
  const full = resolve(dir, relDir);
  if (!existsSync(full)) return [];
  return readdirSync(full, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b));
}

function extractExcerpt(md, maxLen = 220) {
  const stripped = md
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !l.startsWith('|') && !l.startsWith('---') && !l.startsWith('>'))
    .join(' ');
  const clean = strip(stripped).replace(/\s+/g, ' ').trim();
  return clean.length > maxLen ? `${clean.slice(0, maxLen - 1).trimEnd()}…` : clean;
}

function relativeDocHref(fromSlug, toSlug, hash = '') {
  const fromDir = `${HANDBOOKS_REFERENCE_BASE}/${fromSlug}`;
  const toDir = toSlug ? `${HANDBOOKS_REFERENCE_BASE}/${toSlug}` : HANDBOOKS_REFERENCE_BASE;
  const rel = posix.relative(fromDir, toDir);
  const pathPart = rel ? `${rel}/` : '';
  return `${pathPart}${hash}`;
}

export function collectHandbooks(hbDir, { repoUrl, ref, commit, readAt, redactSource = (text) => text }) {
  const sourceRef = ref && ref !== 'main' ? ref : commit;
  const sourceBlobUrl = (relPath) => `${repoUrl}/blob/${sourceRef}/${relPath}`;

  const hbReadme = read(hbDir, 'README.md');
  const hbVersion = read(hbDir, 'handbooks/VERSION').trim();
  const familyTable = tables(hbReadme)[0];
  if (!familyTable?.rows?.length) {
    throw new Error('handbooks README families table: parsed to zero rows at the pinned commit; the upstream heading or table moved. Fix the reader before building.');
  }
  const rawFamilies = familyTable.rows.map((r) => ({
    family: strip(r[0]),
    where: strip(r[1]),
    prefix: strip(r[2]),
  }));

  const ux = read(hbDir, 'handbooks/ux-baseline.md');
  const uxRules = [...ux.matchAll(/^\*\*(UX-\d+) — ([^*]+)\*\*/gm)].map((m) => ({
    id: m[1],
    title: m[2].trim().replace(/\.$/, ''),
  }));
  if (!uxRules.length) {
    throw new Error('handbooks ux-baseline UX rules: parsed to zero rows at the pinned commit; the upstream heading or table moved. Fix the reader before building.');
  }
  const stacks = rawFamilies.filter((f) => /stack/i.test(f.family)).map((f) => ({ ...f }));

  const missingFiles = [];
  const rawDocsByPath = new Map();

  function registerDoc(relPath, meta) {
    if (rawDocsByPath.has(relPath)) return rawDocsByPath.get(relPath);
    const source = readOptional(hbDir, relPath);
    if (source === null) {
      missingFiles.push({ path: relPath, category: meta.category, reason: MISSING_REASON });
      return null;
    }
    const slug = docSlugForPath(relPath);
    // Filter source text before escaping HTML. Parse headings with the same fence and comment rules as the page.
    // Older pins use the former desktop name in three surface lists.
    // Restrict the change to those lists to preserve check names and commands.
    const raw = redactSource(source, relPath)
      .replace(/\bCursor(?=\s+`\.cursor\/rules\/`)/g, 'Grok Build')
      .replaceAll('VS Code, Cursor, Zed', 'VS Code, Grok Build, Zed')
      .replace(/Codex \/(\s+)Cursor \/ Antigravity/g, 'Codex /$1Grok Build / Antigravity');
    const title = renderMarkdown(raw).title ?? meta.fallbackTitle ?? posix.basename(relPath, '.md');
    const entry = {
      slug,
      path: relPath,
      title,
      category: meta.category,
      stackId: meta.stackId ?? null,
      sectionLabel: meta.sectionLabel,
      sourceUrl: sourceBlobUrl(relPath),
      raw,
    };
    rawDocsByPath.set(relPath, entry);
    return entry;
  }

  // 1. All 13 rule families from README.md
  const families = rawFamilies.map((f) => {
    const cleanWhere = f.where.replace(/^\.\//, '');
    if (cleanWhere.endsWith('.md')) {
      const doc = registerDoc(cleanWhere, {
        category: 'family',
        sectionLabel: 'Rule families',
        fallbackTitle: f.family,
      });
      return {
        ...f,
        slug: doc ? doc.slug : null,
        anchor: null,
        available: Boolean(doc),
        reason: doc ? null : MISSING_REASON,
      };
    }
    const stackMatch = cleanWhere.match(/^handbooks\/stacks\/([^/]+)\/?$/);
    if (stackMatch) {
      return { ...f, slug: null, anchor: `stack-${stackMatch[1]}`, available: true, reason: null };
    }
    if (cleanWhere.startsWith('handbooks/ports')) {
      return { ...f, slug: null, anchor: 'ports', available: true, reason: null };
    }
    return { ...f, slug: null, anchor: null, available: true, reason: null };
  });

  // 2. Per-stack rule index
  const discoveredStacks = listSubdirectories(hbDir, 'handbooks/stacks');
  const stackIds = [
    ...CANONICAL_STACK_ORDER,
    ...discoveredStacks.filter((id) => !CANONICAL_STACK_ORDER.includes(id)),
  ];

  const referenceStacks = stackIds.map((stackId) => {
    const stackDirRel = `handbooks/stacks/${stackId}`;
    const meta = STACK_META[stackId] ?? { label: stackId, prefix: '—', expectedFiles: ['architecture.md'], hasRulesDir: false };
    if (!existsSync(resolve(hbDir, stackDirRel))) {
      missingFiles.push({ path: `${stackDirRel}/`, category: 'stack', reason: MISSING_REASON });
      return {
        id: stackId,
        label: meta.label,
        prefix: meta.prefix,
        available: false,
        reason: MISSING_REASON,
        overviewFiles: [],
        ruleFiles: [],
      };
    }

    // Validate expected stack top-level files before discovering additions so missing files reach missingFiles.
    const expectedTop = meta.expectedFiles.map((f) => posix.join(stackDirRel, f));
    const discoveredTop = listMarkdownFiles(hbDir, stackDirRel);
    const allTop = [...new Set([...expectedTop, ...discoveredTop])];
    // Keep architecture.md and README.md first in predictable order.
    const sortedTopLevel = [...allTop].sort((a, b) => {
      const rank = (p) => (p.endsWith('/architecture.md') ? 0 : p.endsWith('/README.md') ? 1 : 2);
      return rank(a) - rank(b) || a.localeCompare(b);
    });
    const overviewFiles = sortedTopLevel
      .map((p) => {
        const doc = registerDoc(p, {
          category: 'stack',
          stackId,
          sectionLabel: `${stackId} · Overview`,
        });
        return doc
          ? { path: doc.path, name: posix.basename(doc.path), slug: doc.slug, title: doc.title, sourceUrl: doc.sourceUrl }
          : null;
      })
      .filter(Boolean);

    const rulesDirRel = `${stackDirRel}/rules`;
    const rulePaths = listMarkdownFiles(hbDir, rulesDirRel);
    if (meta.hasRulesDir && (!existsSync(resolve(hbDir, rulesDirRel)) || rulePaths.length === 0)) {
      missingFiles.push({ path: `${rulesDirRel}/`, category: 'stack', reason: MISSING_REASON });
    }
    const ruleFiles = rulePaths
      .map((p) => {
        const doc = registerDoc(p, {
          category: 'stack',
          stackId,
          sectionLabel: `${stackId} · Rules`,
        });
        return doc
          ? { path: doc.path, name: posix.basename(doc.path), slug: doc.slug, title: doc.title, sourceUrl: doc.sourceUrl }
          : null;
      })
      .filter(Boolean);

    return {
      id: stackId,
      label: meta.label,
      prefix: meta.prefix,
      available: true,
      reason: null,
      overviewFiles,
      ruleFiles,
    };
  });

  // 3. Stack matrix
  const matrixPath = 'handbooks/stack-matrix.md';
  const matrixDoc = registerDoc(matrixPath, {
    category: 'matrix',
    sectionLabel: 'Stack matrix',
    fallbackTitle: 'Stack Matrix',
  });
  let matrixScenarios = [];
  if (matrixDoc) {
    const supportedSec = section(matrixDoc.raw, 'Supported scenarios', 2) ?? matrixDoc.raw;
    const t = tables(supportedSec)[0];
    if (t?.rows?.length) {
      matrixScenarios = t.rows.map((r) => ({
        scenarioId: strip(r[0] ?? ''),
        platform: strip(r[1] ?? ''),
        handbook: strip(r[2] ?? ''),
        scaffoldIds: strip(r[4] ?? ''),
      }));
    }
  }
  const stackMatrix = {
    path: matrixPath,
    available: Boolean(matrixDoc),
    reason: matrixDoc ? null : MISSING_REASON,
    slug: matrixDoc ? matrixDoc.slug : null,
    title: matrixDoc ? matrixDoc.title : 'Stack Matrix',
    sourceUrl: sourceBlobUrl(matrixPath),
    scenarios: matrixScenarios,
  };

  // 4. Port rulings (INDEX + manifest-listed and discovered directed pair files)
  const portsDirRel = 'handbooks/ports';
  const portsIndexPath = 'handbooks/ports/INDEX.md';
  const portsIndexDoc = registerDoc(portsIndexPath, {
    category: 'ports',
    sectionLabel: 'Port rulings',
    fallbackTitle: 'Port rulings — INDEX',
  });
  const manifestPairPaths = [];
  if (portsIndexDoc) {
    const t = tables(portsIndexDoc.raw)[0];
    for (const row of t?.rows ?? []) {
      const fileCell = strip(row[2] ?? '').replace(/^\.\//, '');
      if (fileCell.endsWith('.md') && fileCell !== 'INDEX.md') {
        manifestPairPaths.push(posix.join(portsDirRel, posix.basename(fileCell)));
      }
    }
  }
  const discoveredPairPaths = listMarkdownFiles(hbDir, portsDirRel).filter((p) => p !== portsIndexPath);
  const portPairPaths = [...new Set([...manifestPairPaths, ...discoveredPairPaths])].sort((a, b) => a.localeCompare(b));
  const portPairs = portPairPaths.map((p) => {
    const base = posix.basename(p, '.md');
    const [from, to] = base.split('--');
    const doc = registerDoc(p, {
      category: 'ports',
      sectionLabel: 'Port rulings',
      fallbackTitle: from && to ? `${from} → ${to}` : base,
    });
    return {
      from: from ?? base,
      to: to ?? '',
      path: p,
      name: posix.basename(p),
      slug: doc ? doc.slug : null,
      title: doc ? doc.title : (from && to ? `${from} → ${to}` : base),
      sourceUrl: sourceBlobUrl(p),
      available: Boolean(doc),
      reason: doc ? null : MISSING_REASON,
    };
  });

  const ports = {
    available: Boolean(portsIndexDoc) || portPairs.length > 0,
    reason: Boolean(portsIndexDoc) || portPairs.length > 0 ? null : MISSING_REASON,
    index: portsIndexDoc
      ? { path: portsIndexDoc.path, slug: portsIndexDoc.slug, title: portsIndexDoc.title, sourceUrl: portsIndexDoc.sourceUrl }
      : null,
    pairs: portPairs,
  };

  // 5. Meta / provenance / redaction references
  const metaDocs = META_DOCS.map((m) => {
    const doc = registerDoc(m.path, {
      category: 'meta',
      sectionLabel: 'Provenance & governance',
      fallbackTitle: m.fallbackTitle,
    });
    return {
      path: m.path,
      title: doc ? doc.title : m.fallbackTitle,
      description: m.description,
      slug: doc ? doc.slug : null,
      sourceUrl: sourceBlobUrl(m.path),
      available: Boolean(doc),
      reason: doc ? null : MISSING_REASON,
    };
  });

  // 6. Render every collected document with relative internal link resolution
  const pathToSlug = new Map([...rawDocsByPath.entries()].map(([p, d]) => [p, d.slug]));
  const docList = [...rawDocsByPath.values()];

  const docs = docList.map((doc, idx) => {
    const resolveLink = (rawHref) => {
      const hashIdx = rawHref.indexOf('#');
      const targetPart = hashIdx >= 0 ? rawHref.slice(0, hashIdx) : rawHref;
      const hashPart = hashIdx >= 0 ? rawHref.slice(hashIdx) : '';
      if (!targetPart) return { href: hashPart, external: false };
      const resolvedRel = posix.normalize(posix.join(posix.dirname(doc.path), targetPart));
      if (resolvedRel.startsWith('..')) return null;

      // Exact match to a generated page
      const targetSlug = pathToSlug.get(resolvedRel);
      if (targetSlug) {
        return { href: relativeDocHref(doc.slug, targetSlug, hashPart), external: false };
      }

      // Directory link to a stack or ports section on the reference index
      const cleanDir = resolvedRel.replace(/\/+$/, '');
      const stackDirMatch = cleanDir.match(/^handbooks\/stacks\/([^/]+)$/);
      if (stackDirMatch) {
        return { href: relativeDocHref(doc.slug, '', `#stack-${stackDirMatch[1]}`), external: false };
      }
      if (cleanDir === 'handbooks/ports') {
        return { href: relativeDocHref(doc.slug, '', '#ports'), external: false };
      }

      // Fallback: link to the source file on GitHub at the pinned ref/commit
      return { href: `${sourceBlobUrl(resolvedRel)}${hashPart}`, external: true };
    };

    const rendered = renderMarkdown(doc.raw, { resolveLink, stripFirstH1: true });
    const prev = idx > 0 ? docList[idx - 1] : null;
    const next = idx < docList.length - 1 ? docList[idx + 1] : null;
    return {
      slug: doc.slug,
      path: doc.path,
      title: doc.title,
      category: doc.category,
      stackId: doc.stackId,
      sectionLabel: doc.sectionLabel,
      sourceUrl: doc.sourceUrl,
      html: rendered.html,
      toc: rendered.toc,
      excerpt: extractExcerpt(doc.raw),
      prevSlug: prev ? prev.slug : null,
      prevTitle: prev ? prev.title : null,
      nextSlug: next ? next.slug : null,
      nextTitle: next ? next.title : null,
    };
  });

  return {
    version: hbVersion,
    commit,
    readAt,
    repoUrl,
    sourceRef,
    families,
    stacks,
    uxRules,
    referenceStacks,
    stackMatrix,
    ports,
    metaDocs,
    docs,
    missingFiles,
  };
}
