import * as React from 'react';
import { t } from '@/library/i18n';
import { Badge } from '@/design/Badge';

type Skill = { name: string; alias: string | null; aliasSource: string | null; description: string | null; gate: string | null; group: string | null; frontmatterDescription: string | null; meaningHtml: string | null; stepsHtml: string | null; calledByHtml: string | null; prerequisitesHtml: string[] | null; runsHtml: string[] | null; workflowNames: string[] | null; path: string | null; inReadme: boolean | null; hasPage?: boolean | null };
type Agent = { name: string; alias: string | null; description: string | null; frontmatterDescription: string | null; model: string | null; disciplineHtml: string | null; raisedByHtml: string | null; standingHtml: string | null; modes: Array<{ mode: string; lane: string; stops: string; alias: string | null }> | null; path: string | null };

export type DocsData = {
  allHatsuSkill?: { nodes: Skill[] };
  allHatsuAgent?: { nodes: Agent[] };
  allHatsuGate?: { nodes: Array<{ gate: string; clause: string; whatHtml: string; delegableHtml: string }> };
  allModelTier?: { nodes: Array<{ tier: string; role: string; claudeCode: string; codex: string; cursor: string; antigravity: string }> };
  allHumanPhase?: { nodes: Array<{ phase: string; whatHtml: string; whyHtml: string }> };
  allRunProfile?: { nodes: Array<{ profile: string; perTurnHtml: string; deferredHtml: string; report: string }> };
  allConfigFile?: { nodes: Array<{ file: string; livesIn: string; decidesHtml: string; page: string }> };
  allNenVerb?: { nodes: Array<{ family: string; verb: string; purposeHtml: string; readsHtml: string; json: string; summaryHtml: string | null }> };
  allHandbookFamily?: { nodes: Array<{ family: string; where: string; prefix: string }> };
  allUxRule?: { nodes: Array<{ ruleId: string; title: string }> };
  allChangelogEntry?: { nodes: Array<{ repo: string; title: string; version: string | null; date: string | null; bullets: string[]; truncated: boolean }> };
  allSourceRepo?: { nodes: Array<{ name: string; ref: string; version: string; commit: string; readAt: string; skillCount?: number | null; agentCount?: number | null; verbCount?: number | null }> };
  nenDependency?: { minimum: string; pinnedRef: string; source: string; bootstrapUrl: string | null; bootstrapScriptSha256: string | null } | null;
};

export const DocsDataContext = React.createContext<DocsData | null>(null);
export const DOCS_DATA_SLICES = ['skills', 'agents', 'gates', 'tiers', 'phases', 'profiles', 'config', 'verbs', 'handbooks', 'ux', 'changelog'] as const;
export type DocsSlice = (typeof DOCS_DATA_SLICES)[number];

export function useDocsData(): DocsData {
  const data = React.useContext(DocsDataContext);
  if (!data) throw new Error('DocsDataContext is missing: docs data components render only inside DocPage (or a test provider).');
  return data;
}

export function slice<K extends keyof DocsData>(data: DocsData, key: K, frontmatterKey: DocsSlice): NonNullable<DocsData[K]> {
  const v = data[key];
  if (v === undefined || v === null) throw new Error(`docs data '${String(key)}' is not on this page: add \`${frontmatterKey}\` to the page's frontmatter \`data\` list.`);
  return v as NonNullable<DocsData[K]>;
}

/** code name · alias, the docs' public name for a skill or agent (D4: both on OSS and docs pages). */
export function Name({ code, alias, proposed }: { code: string; alias: string | null; proposed?: string }) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-x-2">
      <code className="text-text">{code}</code>
      {alias ? <span className="text-muted">· {alias}</span> : null}
      {proposed ? <Badge kind="proposed">{t('badges.proposed')}: {proposed}</Badge> : null}
    </span>
  );
}

/** A table in a keyboard-focusable scroll region (axe scrollable-region-focusable; UX-7 no page overflow). */
export function Table({ children, cols, ...rest }: React.TableHTMLAttributes<HTMLTableElement> & { cols?: Array<'xs' | 's' | 'm' | 'l'> }) {
  return (
    <div className="table-scroll" tabIndex={0}>
      <table className={cols ? 'table-fixed-cols' : undefined} {...rest}>
        {cols ? <colgroup>{cols.map((c, i) => <col key={i} className={`c-${c}`} />)}</colgroup> : null}
        {children}
      </table>
    </div>
  );
}

export function SourceStamp() {
  const d = useDocsData();
  const by = Object.fromEntries(slice(d, 'allSourceRepo', 'skills').nodes.map((n) => [n.name, n]));
  return (
    <p className="font-mono text-xs text-muted">
      {t('docs.readAt')}: hatsu {by.hatsu?.commit.slice(0, 10)} (v{by.hatsu?.version}) · nen {by.nen?.commit.slice(0, 10)} (v{by.nen?.version}) · handbooks {by.handbooks?.commit.slice(0, 10)} ({by.handbooks?.version}) · {by.hatsu?.readAt}
    </p>
  );
}
