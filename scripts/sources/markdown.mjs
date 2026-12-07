/**
 * Deterministic, SEC-7-safe Markdown → HTML renderer for generated handbooks
 * reference pages. Zero runtime dependencies: runs only at build time inside
 * scripts/sources/collect.mjs before deepRedact().
 *
 * Security invariants:
 * - Raw HTML in source markdown is escaped via esc(), never passed through.
 * - HTML comments (<!-- ... -->) are stripped outside fenced code blocks.
 * - External hrefs pass safeHref() (http/https only, re-serialised).
 * - Internal links resolve through caller-supplied resolveLink(), emitting
 *   relative URLs (safe under any Gatsby PATH_PREFIX) or external GitHub URLs.
 * - Tables wrap in <div class="table-scroll" tabindex="0"> and code blocks
 *   carry tabindex="0" (axe scrollable-region-focusable; UX-7).
 */
import { esc, safeHref } from './lib.mjs';

export function slugifyHeading(text) {
  // Preserve underscores, Unicode letters and each original space in GitHub-style fragment links.
  return plainText(text).toLowerCase().replace(/[^\p{L}\p{M}\p{N}_ -]/gu, '').replace(/ /g, '-') || 'section';
}

function plainText(md) {
  return md
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/~~([^~]+)~~/g, '$1')
    .trim();
}

function splitTableCells(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const out = [];
  let cur = '';
  let inCode = false;
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '`') inCode = !inCode;
    if (ch === '\\' && trimmed[i + 1] === '|') {
      cur += '|';
      i++;
      continue;
    }
    if (ch === '|' && !inCode) {
      out.push(cur.trim());
      cur = '';
      continue;
    }
    cur += ch;
  }
  out.push(cur.trim());
  return out;
}

/**
 * Render inline markdown safely. Replaces code spans (`...`) and markdown links
 * with opaque placeholders first so emphasis (**...**, *...*, ~~...~~) works
 * across inline code and link tokens (e.g. `**SW-4 — `@MainActor` only**`),
 * while still escaping all text and sanitising every href.
 */
export function renderInline(md, resolveLink) {
  if (!md) return '';
  const tokens = [];
  let masked = '';

  let i = 0;
  while (i < md.length) {
    // Strip any raw NUL bytes in input so placeholder delimiters cannot collide.
    if (md[i] === '\u0000') {
      i++;
      continue;
    }

    // Inline code span
    if (md[i] === '`') {
      let endTick = i;
      while (endTick < md.length && md[endTick] === '`') endTick++;
      const fence = md.slice(i, endTick);
      const close = md.indexOf(fence, endTick);
      if (close >= 0) {
        const idx = tokens.length;
        tokens.push(`<code>${esc(md.slice(endTick, close))}</code>`);
        masked += `\u0000${idx}\u0000`;
        i = close + fence.length;
        continue;
      }
    }

    // Markdown link [label](href), allowing inline code spans inside label
    if (md[i] === '[') {
      const parsed = tryParseLink(md, i);
      if (parsed) {
        const idx = tokens.length;
        const labelHtml = renderInline(parsed.label, null);
        tokens.push(formatLink(labelHtml, parsed.href, resolveLink));
        masked += `\u0000${idx}\u0000`;
        i = parsed.nextIndex;
        continue;
      }
    }

    masked += md[i];
    i++;
  }

  const formatted = formatText(masked);
  return formatted.replace(/\u0000(\d+)\u0000/g, (_, n) => tokens[Number(n)] ?? '');
}

function tryParseLink(md, start) {
  let j = start + 1;
  while (j < md.length && md[j] !== ']') {
    if (md[j] === '`') {
      let endTick = j;
      while (endTick < md.length && md[endTick] === '`') endTick++;
      const fence = md.slice(j, endTick);
      const close = md.indexOf(fence, endTick);
      if (close < 0) return null;
      j = close + fence.length;
      continue;
    }
    if (md[j] === '\n') return null;
    j++;
  }
  if (j >= md.length || md[j] !== ']' || md[j + 1] !== '(') return null;
  const closeParen = md.indexOf(')', j + 2);
  if (closeParen < 0) return null;
  const rawInside = md.slice(j + 2, closeParen).trim();
  if (!rawInside || rawInside.includes('\n')) return null;
  const href = rawInside.replace(/\s+"[^"]*"$/, '').trim();
  return { label: md.slice(start + 1, j), href, nextIndex: closeParen + 1 };
}

function formatLink(labelHtml, rawHref, resolveLink) {
  if (/^https?:\/\//i.test(rawHref)) {
    const h = safeHref(rawHref);
    return h ? `<a href="${esc(h)}" rel="noopener">${labelHtml}</a>` : labelHtml;
  }
  if (/^#[A-Za-z0-9_.-]+$/.test(rawHref)) {
    return `<a href="${esc(rawHref)}">${labelHtml}</a>`;
  }
  if (typeof resolveLink === 'function') {
    const resolved = resolveLink(rawHref);
    if (resolved && resolved.href) {
      if (resolved.external) {
        const h = safeHref(resolved.href);
        return h ? `<a href="${esc(h)}" rel="noopener">${labelHtml}</a>` : labelHtml;
      }
      // Relative internal link: reject scheme-like or protocol-relative values.
      if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(resolved.href) && !resolved.href.startsWith('//') && !/[\s"'<>]/.test(resolved.href)) {
        return `<a href="${esc(resolved.href)}">${labelHtml}</a>`;
      }
    }
  }
  return labelHtml;
}

function formatText(text) {
  let s = esc(text);
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/~~([^~\n]+)~~/g, '<del>$1</del>');
  s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  s = s.replace(/&lt;br\s*\/?&gt;/gi, '<br/>');
  return s;
}

function stripHtmlCommentsOutsideFences(md) {
  const lines = md.split(/\r?\n/);
  const out = [];
  let inFence = false;
  let fenceChar = '';
  let inComment = false;
  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
    if (!inComment && fenceMatch) {
      const ch = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = ch;
      } else if (ch === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    let cur = line;
    if (inComment) {
      const end = cur.indexOf('-->');
      if (end < 0) continue;
      cur = cur.slice(end + 3);
      inComment = false;
    }
    while (cur.includes('<!--')) {
      const start = cur.indexOf('<!--');
      const end = cur.indexOf('-->', start + 4);
      if (end >= 0) {
        cur = cur.slice(0, start) + cur.slice(end + 3);
      } else {
        cur = cur.slice(0, start);
        inComment = true;
        break;
      }
    }
    out.push(cur);
  }
  return out.join('\n');
}

function isTableStart(lines, i) {
  return (
    i + 1 < lines.length &&
    lines[i].trim().startsWith('|') &&
    /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])
  );
}

function isBlockStarter(lines, i) {
  const l = lines[i];
  if (!l || !l.trim()) return true;
  if (/^\s*(`{3,}|~{3,})/.test(l)) return true;
  if (/^#{1,6}\s+/.test(l)) return true;
  if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(l)) return true;
  if (/^\s*>\s?/.test(l)) return true;
  if (/^\s*[-*+]\s+/.test(l)) return true;
  if (/^\s*\d+\.\s+/.test(l)) return true;
  if (isTableStart(lines, i)) return true;
  return false;
}

/**
 * Render a full Markdown document to safe HTML + extracted title and H2 TOC.
 * @param {string} md
 * @param {{ resolveLink?: ((href: string) => { href: string; external?: boolean } | null) | null, stripFirstH1?: boolean }} [options]
 */
export function renderMarkdown(md, { resolveLink = null, stripFirstH1 = true } = {}) {
  const cleaned = stripHtmlCommentsOutsideFences(md);
  const lines = cleaned.split(/\r?\n/);
  const usedIds = new Map();
  const nextId = (raw) => {
    const base = slugifyHeading(raw);
    let n = usedIds.get(base) ?? 0;
    let id = base;
    while (usedIds.has(id)) id = `${base}-${++n}`;
    usedIds.set(base, n);
    usedIds.set(id, 0);
    return id;
  };

  let title = null;
  let skippedFirstH1 = false;
  const toc = [];

  function renderBlocks(blockLines) {
    const html = [];
    let i = 0;
    while (i < blockLines.length) {
      const line = blockLines[i];
      if (!line.trim()) {
        i++;
        continue;
      }

      // Fenced code block
      const fence = line.match(/^\s*(`{3,}|~{3,})\s*([\w-]*)/);
      if (fence) {
        const marker = fence[1][0];
        const minLen = fence[1].length;
        const lang = fence[2] || '';
        const buf = [];
        i++;
        while (i < blockLines.length) {
          const close = blockLines[i].match(/^\s*(`{3,}|~{3,})\s*$/);
          if (close && close[1][0] === marker && close[1].length >= minLen) {
            i++;
            break;
          }
          buf.push(blockLines[i]);
          i++;
        }
        const cls = lang ? ` class="language-${esc(lang)}"` : '';
        html.push(`<pre tabindex="0"><code${cls}>${esc(buf.join('\n'))}</code></pre>`);
        continue;
      }

      // Heading
      const heading = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
      if (heading) {
        const level = heading[1].length;
        const rawText = heading[2].trim();
        const text = plainText(rawText);
        if (level === 1 && title === null) {
          title = text;
          if (stripFirstH1 && !skippedFirstH1) {
            skippedFirstH1 = true;
            i++;
            continue;
          }
        }
        const renderLevel = level === 1 && stripFirstH1 ? 2 : level;
        const id = nextId(rawText);
        if (renderLevel === 2) toc.push({ id, title: text });
        html.push(`<h${renderLevel} id="${esc(id)}" class="scroll-mt-24">${renderInline(rawText, resolveLink)}</h${renderLevel}>`);
        i++;
        continue;
      }

      // Horizontal rule
      if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) {
        html.push('<hr />');
        i++;
        continue;
      }

      // Table
      if (isTableStart(blockLines, i)) {
        const header = splitTableCells(blockLines[i]);
        i += 2;
        const rows = [];
        while (i < blockLines.length && blockLines[i].trim().startsWith('|')) {
          rows.push(splitTableCells(blockLines[i]));
          i++;
        }
        const thead = `<thead><tr>${header.map((c) => `<th>${renderInline(c, resolveLink)}</th>`).join('')}</tr></thead>`;
        const tbody = `<tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c, resolveLink)}</td>`).join('')}</tr>`).join('')}</tbody>`;
        html.push(`<div class="table-scroll" tabindex="0"><table>${thead}${tbody}</table></div>`);
        continue;
      }

      // Blockquote
      if (/^\s*>\s?/.test(line)) {
        const qLines = [];
        while (i < blockLines.length && /^\s*>\s?/.test(blockLines[i])) {
          qLines.push(blockLines[i].replace(/^\s*>\s?/, ''));
          i++;
        }
        html.push(`<blockquote>${renderBlocks(qLines)}</blockquote>`);
        continue;
      }

      // Unordered or ordered list (with recursive child blocks: nested lists, fenced code, blockquotes)
      const ulMatch = line.match(/^(\s*)([-*+])\s+(.*)$/);
      const olMatch = !ulMatch ? line.match(/^(\s*)(\d+)\.\s+(.*)$/) : null;
      if (ulMatch || olMatch) {
        const ordered = Boolean(olMatch);
        const baseIndent = (ulMatch ? ulMatch[1] : olMatch[1]).length;
        const tag = ordered ? 'ol' : 'ul';
        const itemRe = ordered
          ? new RegExp(`^\\s{0,${baseIndent}}\\d+\\.\\s+(.*)$`)
          : new RegExp(`^\\s{0,${baseIndent}}[-*+]\\s+(.*)$`);
        const items = [];

        while (i < blockLines.length) {
          const cur = blockLines[i];
          const curIndent = (cur.match(/^(\s*)/)?.[1] ?? '').length;
          if (curIndent !== baseIndent) break;
          const m = cur.match(itemRe);
          if (!m) break;

          const firstText = m[1];
          const childLines = [];
          let inChildFence = false;
          let childFenceChar = '';
          i++;

          while (i < blockLines.length) {
            const next = blockLines[i];
            if (!next.trim()) {
              if (inChildFence) {
                childLines.push('');
                i++;
                continue;
              }
              // Keep blank line only if followed by a more-indented continuation of this item.
              let look = i + 1;
              while (look < blockLines.length && !blockLines[look].trim()) look++;
              if (look < blockLines.length) {
                const nextNonBlankIndent = (blockLines[look].match(/^(\s*)/)?.[1] ?? '').length;
                if (nextNonBlankIndent > baseIndent) {
                  childLines.push('');
                  i++;
                  continue;
                }
              }
              break;
            }

            const nextIndent = (next.match(/^(\s*)/)?.[1] ?? '').length;
            if (!inChildFence && nextIndent <= baseIndent) break;

            const dedent = Math.min(nextIndent, baseIndent + (ordered ? 3 : 2));
            const strippedLine = next.slice(dedent);
            const fm = strippedLine.match(/^\s*(`{3,}|~{3,})/);
            if (fm) {
              const ch = fm[1][0];
              if (!inChildFence) {
                inChildFence = true;
                childFenceChar = ch;
              } else if (ch === childFenceChar) {
                inChildFence = false;
                childFenceChar = '';
              }
            }
            childLines.push(strippedLine);
            i++;
          }

          // Check whether childLines contain any block structure (nested list, code fence, blockquote, table, blank line).
          const hasChildBlocks = childLines.some(
            (cl, idx) => !cl.trim() || isBlockStarter(childLines, idx),
          );
          if (childLines.length === 0) {
            items.push(`<li>${renderInline(firstText, resolveLink)}</li>`);
          } else if (!hasChildBlocks) {
            const joined = [firstText, ...childLines.map((cl) => cl.trim())].join(' ');
            items.push(`<li>${renderInline(joined, resolveLink)}</li>`);
          } else {
            // Collect leading inline continuation lines before the first child block.
            const lead = [firstText];
            let splitAt = 0;
            while (splitAt < childLines.length && childLines[splitAt].trim() && !isBlockStarter(childLines, splitAt)) {
              lead.push(childLines[splitAt].trim());
              splitAt++;
            }
            const leadHtml = renderInline(lead.join(' '), resolveLink);
            const restHtml = renderBlocks(childLines.slice(splitAt));
            items.push(`<li>${leadHtml}\n${restHtml}</li>`);
          }
        }
        html.push(`<${tag}>${items.join('')}</${tag}>`);
        continue;
      }

      // Paragraph
      const pLines = [line.trim()];
      i++;
      while (i < blockLines.length && !isBlockStarter(blockLines, i)) {
        pLines.push(blockLines[i].trim());
        i++;
      }
      html.push(`<p>${renderInline(pLines.join(' '), resolveLink)}</p>`);
    }
    return html.join('\n');
  }

  const html = renderBlocks(lines);
  return { title, html, toc };
}
