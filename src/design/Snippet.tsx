import * as React from 'react';
import { graphql, useStaticQuery } from 'gatsby';
import { SnippetBlock } from './SnippetBlock';

export { SnippetBlock };

type SnippetNode = { key: string; lang: string; code: string; html: string; source: string };

export function useSnippets(): Record<string, SnippetNode> {
  const data = useStaticQuery<{ allSnippet: { nodes: SnippetNode[] } }>(graphql`
    query AllSnippets { allSnippet { nodes { key lang code html source } } }
  `);
  return React.useMemo(() => Object.fromEntries(data.allSnippet.nodes.map((n) => [n.key, n])), [data]);
}

/** A code snippet read from the source repositories at build time (highlighted by shiki in the collector, no runtime highlighter). */
export function Snippet({ id, caption, showSource = false, className = '' }: { id: string; caption?: string; showSource?: boolean; className?: string }) {
  const snippets = useSnippets();
  const s = snippets[id];
  if (!s) throw new Error(`unknown snippet: ${id}`);
  return <SnippetBlock {...s} caption={caption} showSource={showSource} className={className} />;
}
