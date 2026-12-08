/** Extract the same display labels and input aliases as Hatsu's DIRECT-MATRIX. */
import { isDeepStrictEqual } from 'node:util';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export function modelMatrix(workflow, registry) {
  const providers = [
    ['claude', 'claude-code', 'Claude Code', '🟠'],
    ['codex', 'codex', 'Codex', '🟢'],
    ['antigravity', 'antigravity', 'Antigravity', '🔵'],
    ['cursor', 'cursor', 'Grok Build', '⚫'],
  ];
  // Some workflow aliases share a model across tiers. Economy-only aliases
  // have no routing entry in Direct and therefore no versioned snapshot.
  const economy = { haiku: 'Claude Haiku', luna: 'GPT Luna', flash: 'Gemini 3.8 Flash' };
  return providers.map(([key, surface, name, marker]) => {
    const models = workflow.models[key];
    const byInput = new Map();
    for (const [id, item] of Object.entries(registry.aliases)) {
      if (item.surface !== surface) continue;
      const display = registry.snapshot.aliases[id].primary;
      byInput.set(models[item.tier], display);
    }
    const tiers = {};
    for (const tier of ['frontier', 'deep', 'fast', 'economy']) {
      const input = models[tier];
      const display = byInput.get(input) ?? (tier === 'economy' && Object.hasOwn(economy, input) ? economy[input] : null);
      if (!input || !display) throw new Error(`Missing model for ${surface}/${tier}`);
      tiers[tier] = { display, input };
    }
    return { name, marker, tiers };
  });
}

// Older published plugins may predate the reviewed market snapshot.
export function verifyMatrix(matrix, workflow, registry) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(registry.snapshot.asOf)) throw new Error('Missing Direct snapshot date');
  if (registry.snapshot.asOf < matrix.asOf) return;
  if (registry.snapshot.asOf !== matrix.asOf || !isDeepStrictEqual(modelMatrix(workflow, registry), matrix.providers)) {
    throw new Error('Model matrix changed. Regenerate scripts/sources/model-matrix.mjs against the Hatsu pin per docs/SOURCES.md.');
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [checkout, commit] = process.argv.slice(2);
  if (!checkout || !/^[0-9a-f]{40}$/.test(commit)) throw new Error('Supply a Hatsu checkout and full commit SHA');
  const read = (path) => JSON.parse(execFileSync('git', ['-C', checkout, 'show', `${commit}:${path}`], { encoding: 'utf8' }));
  const registry = read('contracts/direct.registry.json');
  const matrix = { commit, asOf: registry.snapshot.asOf, providers: modelMatrix(read('nen/workflow.json'), registry) };
  writeFileSync(new URL('../../src/data/model-matrix.json', import.meta.url), JSON.stringify(matrix, null, 2) + '\n');
}
