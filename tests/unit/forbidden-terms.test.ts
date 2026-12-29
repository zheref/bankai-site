import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { forbiddenPattern } from '../helpers/forbidden';
import { generatedDir, root } from '../helpers/generated';
import en from '@/i18n/en.json';

describe('internal codenames never reach the site', () => {
  it('are absent from every generated data file the pages read (the collector redacts them)', () => {
    for (const f of readdirSync(generatedDir)) {
      if (f === 'report.json') continue; // the report records the redactions by term
      const text = readFileSync(resolve(generatedDir, f), 'utf8');
      expect(text.match(forbiddenPattern), f).toBeNull();
    }
  });
  it('are absent from the copy, the names map, the brand data, the skill guides and the docs sources', () => {
    const skillGuides = readdirSync(resolve(root, 'src/data/skill-guides')).filter((f) => f.endsWith('.json')).map((f) => `src/data/skill-guides/${f}`);
    const walkDocs = (dir: string, prefix: string): string[] => readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      const rel = `${prefix}/${name}`;
      return statSync(full).isDirectory() ? walkDocs(full, rel) : [rel];
    });
    const files = ['src/i18n/en.json', 'src/data/names.json', 'src/brand/tokens.json', 'src/brand/positioning.md', 'site.config.ts', ...skillGuides, ...walkDocs(resolve(root, 'src/content/docs'), 'src/content/docs')];
    for (const f of files) expect(readFileSync(resolve(root, f), 'utf8').match(forbiddenPattern), f).toBeNull();
    expect(JSON.stringify(en).match(forbiddenPattern)).toBeNull();
  });
});
