import { renderInline, renderMarkdown, slugifyHeading } from '../../scripts/sources/markdown.mjs';

describe('handbook source formatting', () => {
  it.each(['[label](bad', '[label]()', '[la\nbel](url)', '[label](two\nlines)', '[`unfinished](url)', '[label](https://bad host)'])('does not create links for %j', (text) => {
    expect(renderInline(text, null)).not.toContain('<a ');
  });

  it('rejects invalid external links even when returned by a resolver', () => {
    expect(renderInline('[source](file.md)', () => ({ external: true, href: 'file:///tmp/private' }))).toBe('source');
  });

  it('uses a valid fallback anchor and preserves later document headings', () => {
    expect(slugifyHeading('!!!')).toBe('section');
    expect(renderMarkdown('# Introduction\n# !!!').html).toContain('<h2 id="section"');
    expect(renderMarkdown('# Introduction', { stripFirstH1: false }).html).toContain('<h1 id="introduction"');
  });

  it('separates quotes, dividers and lists from immediately preceding prose', () => {
    const result = renderMarkdown('text\n> quote\n\nintro\n---\n\nitems\n- first\n\n  details\n- second\n\nsteps\n1. one\n   - substep\n2. two');
    for (const tag of ['blockquote', 'hr', 'ul', 'ol']) expect(result.html).toContain('<' + tag);
    expect(result.html).toContain('details');
    expect(result.html).toContain('substep');
  });
});
