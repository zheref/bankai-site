import * as React from 'react';

/** Pure presentation block for build-time Shiki-highlighted snippets (no static query attached). */
export function SnippetBlock({ code, html, source, caption, showSource = false, className = '' }: { code: string; html: string; source?: string; caption?: string; showSource?: boolean; className?: string }) {
  const [state, setState] = React.useState<'idle' | 'copied' | 'failed'>('idle');
  const copy = async () => {
    try { await navigator.clipboard.writeText(code); setState('copied'); } catch { setState('failed'); }
    setTimeout(() => setState('idle'), 2000);
  };
  const label = state === 'copied' ? 'Copied' : state === 'failed' ? 'Copy failed: select the text' : 'Copy';
  return (
    <figure className={`snippet min-w-0 max-w-full ${className}`}>
      <div className="mb-1 flex items-center justify-between gap-3">
        {caption ? <figcaption className="font-mono text-xs uppercase tracking-wide text-muted">{caption}</figcaption> : <span />}
        <button type="button" onClick={copy} aria-live="polite" className="min-h-11 min-w-11 rounded-md border border-line bg-surface px-3 font-mono text-xs text-text hover:border-accent">
          {label}
        </button>
      </div>
      <div className="snippet-body min-w-0" dangerouslySetInnerHTML={{ __html: html }} />
      {showSource && source ? <p className="mt-1 font-mono text-xs text-muted">source: {source}</p> : null}
    </figure>
  );
}
