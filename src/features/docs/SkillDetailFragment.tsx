import * as React from 'react';
import { Link } from 'gatsby';
import { siteConfig } from '@config';
import { t } from '@/library/i18n';
import { InlineMd } from '@/design/InlineMd';
import { SnippetBlock } from '@/design/SnippetBlock';
import { Name, SourceStamp, Table } from '@/features/docs/DocsPrimitives';

export type SkillArgument = { token: string; required: boolean; description: string };
export type SkillExample = { title: string; command: string; commandHtml: string; output: string | null; outputHtml: string | null; outcome: string; sourceRef: string };
export type SkillRelated = { name: string; reason: string };

export type SkillDocData = {
  title: string;
  nature: string | null;
  whenToUse: string;
  invocationCode: string;
  invocationHtml: string;
  arguments: SkillArgument[];
  examples: SkillExample[];
  noExampleNote: string | null;
  relatedSkills: SkillRelated[];
  referencedSkills: string[];
  limits: string[];
};

export type SkillNode = {
  name: string;
  alias: string | null;
  description: string | null;
  gate: string | null;
  group: string | null;
  frontmatterDescription: string | null;
  meaningHtml: string | null;
  stepsHtml: string | null;
  calledByHtml: string | null;
  prerequisitesHtml: string[] | null;
  runsHtml: string[] | null;
  workflowNames: string[] | null;
  path: string | null;
  hasPage: boolean | null;
  skillDoc: SkillDocData | null;
};

export type RelatedSkillLookup = Record<string, { alias: string | null; hasPage?: boolean | null }>;

export const skillPath = (name: string) => `/docs/hatsu-guide/skills/${name}/`;
export const skillCardAnchor = (name: string) => `/docs/hatsu-guide/#skill-${name}`;

const GROUP_LABELS: Record<string, string> = {
  session: 'Session and host',
  'turn-loop': 'The turn loop',
  'pr-side': 'The PR side',
  backlog: 'Issues, backlog and reports',
  'release-canon': 'Release, consumers and canon',
};

export const SKILL_TOC: Array<{ url: string; title: string }> = [
  { url: '#what-it-does', title: 'What it does' },
  { url: '#arguments', title: 'Arguments' },
  { url: '#examples', title: 'Worked examples' },
  { url: '#what-runs', title: 'What runs and limits' },
  { url: '#related-skills', title: 'Related skills' },
];

export function SkillDetailFragment({
  skill,
  sourceRef,
  skillIndex,
}: {
  skill: SkillNode;
  sourceRef: string;
  skillIndex: RelatedSkillLookup;
}) {
  const doc = skill.skillDoc;
  if (!doc) throw new Error(`SkillDetailFragment: missing skillDoc for ${skill.name}`);
  const proposed = Object.fromEntries(siteConfig.proposedRenames.map((r) => [r.from, r.to]));
  const guideHref = skillCardAnchor(skill.name);
  const groupLabel = skill.group ? (GROUP_LABELS[skill.group] ?? skill.group) : null;
  const sourceUrl = skill.path ? `${siteConfig.github.hatsu}/blob/${sourceRef}/${skill.path}` : null;
  const sourceLabel = /^[0-9a-f]{40}$/i.test(sourceRef) ? sourceRef.slice(0, 10) : sourceRef;

  return (
    <article data-testid="skill-detail" data-skill-page={skill.name}>
      <p className="mb-4 text-sm">
        <Link to={guideHref} className="inline-flex min-h-11 items-center font-mono text-xs text-accent no-underline hover:underline" data-testid="back-to-guide-top">
          ← {t('docs.backToGuide')} (#skill-{skill.name})
        </Link>
      </p>

      <h1 className="text-3xl font-semibold sm:text-4xl">
        <Name code={skill.name} alias={skill.alias} proposed={proposed[skill.name]} />
      </h1>
      {skill.description ? <p className="mt-2 text-lg text-muted">{skill.description}</p> : null}

      <dl className="not-prose mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-md border border-line bg-surface px-4 py-2 text-xs text-muted">
        {groupLabel ? (
          <div>
            <dt className="inline font-mono uppercase">group: </dt>
            <dd className="inline text-text">{groupLabel}</dd>
          </div>
        ) : null}
        {skill.gate ? (
          <div>
            <dt className="inline font-mono uppercase">{t('docs.gate')}: </dt>
            <dd className="inline text-text">{skill.gate}</dd>
          </div>
        ) : null}
        {doc.nature ? (
          <div data-testid="skill-nature">
            <dt className="inline font-mono uppercase">nature: </dt>
            <dd className="inline text-text">{doc.nature}</dd>
          </div>
        ) : null}
        {sourceUrl && skill.path ? (
          <div className="inline-flex items-center gap-1">
            <dt className="inline font-mono uppercase">source: </dt>
            <dd className="inline">
              <a href={sourceUrl} rel="noopener" className="inline-flex min-h-11 items-center font-mono text-accent">{skill.path}</a>
            </dd>
          </div>
        ) : null}
      </dl>

      <div className="mt-4">
        <SourceStamp />
      </div>

      <section id="what-it-does" className="mt-8 scroll-mt-24">
        <h2>{t('docs.whatItDoes')}</h2>
        <p>{doc.whenToUse}</p>
        {skill.meaningHtml ? (
          <p className="text-sm text-muted">
            <strong className="text-text">{t('docs.meaning')}: </strong>
            <InlineMd html={skill.meaningHtml} />
          </p>
        ) : null}
        {skill.frontmatterDescription ? (
          <details className="mt-3 text-sm text-muted">
            <summary className="inline-flex min-h-11 cursor-pointer items-center font-mono text-xs">SKILL.md frontmatter description, verbatim</summary>
            <p className="mt-2">{skill.frontmatterDescription}</p>
          </details>
        ) : null}
      </section>

      <section id="arguments" className="mt-10 scroll-mt-24">
        <h2>{t('docs.arguments')}</h2>
        <div className="not-prose mt-3">
          <SnippetBlock
            code={doc.invocationCode}
            html={doc.invocationHtml}
            caption="Invocation"
            source={skill.path ? `hatsu:${skill.path} (${sourceLabel})` : undefined}
            showSource
          />
        </div>
        {doc.arguments.length ? (
          <div className="mt-6">
            <Table cols={['m', 'xs', 'l']} data-testid="skill-arguments-table">
              <thead>
                <tr>
                  <th>Argument</th>
                  <th>Required</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {doc.arguments.map((arg) => (
                  <tr key={arg.token}>
                    <td><code>{arg.token}</code></td>
                    <td>{arg.required ? 'Yes' : 'No'}</td>
                    <td>{arg.description}</td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        ) : (
          <p className="mt-4 text-sm text-muted">This skill takes no arguments.</p>
        )}
      </section>

      <section id="examples" className="mt-10 scroll-mt-24">
        <h2>{t('docs.workedExamples')}</h2>
        {doc.examples.length ? (
          <div className="mt-4 space-y-6" data-testid="skill-examples">
            {doc.examples.map((ex, i) => (
              <div key={`${ex.title}-${i}`} className="surface p-4">
                <h3 className="mt-0 text-base font-semibold">{ex.title}</h3>
                <div className="not-prose mt-3 space-y-3">
                  <SnippetBlock code={ex.command} html={ex.commandHtml} caption="Command" />
                  {ex.output && ex.outputHtml ? (
                    <SnippetBlock code={ex.output} html={ex.outputHtml} caption="Observed output" />
                  ) : null}
                </div>
                <p className="mt-3 text-sm">{ex.outcome}</p>
                <p className="mt-1 font-mono text-xs text-muted">source: {sourceUrl ? (
                  <a href={sourceUrl + (ex.sourceRef.match(/#L[1-9]\d*$/)?.[0] ?? '')} rel="noopener">{ex.sourceRef}</a>
                ) : ex.sourceRef}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-md border border-line bg-surface p-4 text-sm text-muted" data-testid="skill-no-examples">
            {doc.noExampleNote}
          </p>
        )}
      </section>

      <section id="what-runs" className="mt-10 scroll-mt-24">
        <h2>{t('docs.whatRunsAndLimits')}</h2>
        {skill.stepsHtml || skill.prerequisitesHtml?.length || skill.calledByHtml ? (
          <dl className="mt-3 grid gap-y-2 text-sm text-muted sm:grid-cols-[9rem_1fr] sm:gap-x-4">
            {skill.stepsHtml ? (
              <>
                <dt className="font-mono text-xs uppercase text-text">{t('docs.runs')}</dt>
                <dd><InlineMd html={skill.stepsHtml} /></dd>
              </>
            ) : null}
            {skill.prerequisitesHtml?.length ? (
              <>
                <dt className="font-mono text-xs uppercase text-text">{t('docs.prerequisites')}</dt>
                <dd>{skill.prerequisitesHtml.map((h, i) => <InlineMd key={i} as="div" html={h} />)}</dd>
              </>
            ) : null}
            {skill.calledByHtml ? (
              <>
                <dt className="font-mono text-xs uppercase text-text">{t('docs.calledBy')}</dt>
                <dd><InlineMd html={skill.calledByHtml} /></dd>
              </>
            ) : null}
          </dl>
        ) : null}
        {doc.limits.length ? (
          <ul className="mt-4" data-testid="skill-limits">
            {doc.limits.map((limit, i) => <li key={i}>{limit}</li>)}
          </ul>
        ) : null}
      </section>

      <section id="related-skills" className="mt-10 scroll-mt-24">
        <h2>{t('docs.relatedSkills')}</h2>
        <ul className="not-prose mt-3 grid gap-3 sm:grid-cols-2" data-testid="related-skills">
          {doc.relatedSkills.map((rel) => {
            const target = skillIndex[rel.name];
            const to = target?.hasPage ? skillPath(rel.name) : skillCardAnchor(rel.name);
            return (
              <li key={rel.name} className="surface p-3">
                <Link to={to} className="inline-flex min-h-11 items-center font-mono text-sm font-semibold text-accent no-underline hover:underline">
                  <code>{rel.name}</code>
                  {target?.alias ? <span className="ml-2 font-sans text-xs font-normal text-muted">· {target.alias}</span> : null}
                </Link>
                <p className="mt-1 text-sm text-muted">{rel.reason}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <p className="mt-10 border-t border-line pt-6 text-sm">
        <Link to={guideHref} className="inline-flex min-h-11 items-center font-mono text-xs text-accent no-underline hover:underline" data-testid="back-to-guide-bottom">
          ← {t('docs.backToGuide')} (#skill-{skill.name})
        </Link>
      </p>
    </article>
  );
}
