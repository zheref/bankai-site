import * as React from 'react';
import { Link } from 'gatsby';
import matrix from '@/data/model-matrix.json';
import { siteConfig } from '@config';
import { t } from '@/library/i18n';
import { InlineMd } from '@/design/InlineMd';
import { Badge } from '@/design/Badge';
import { Snippet } from '@/design/Snippet';
import { Mark } from '@/design/Mark';
import {
  DocsDataContext,
  DOCS_DATA_SLICES,
  useDocsData,
  slice,
  Name,
  Table,
  SourceStamp,
  type DocsData,
  type DocsSlice,
} from './DocsPrimitives';

export { DocsDataContext, DOCS_DATA_SLICES, useDocsData, Name, Table, SourceStamp, type DocsData, type DocsSlice };

export function Pre(props: React.HTMLAttributes<HTMLPreElement>) {
  return <pre tabIndex={0} {...props} />;
}

export function Versions() {
  const d = useDocsData();
  const by = Object.fromEntries(slice(d, 'allSourceRepo', 'skills' /* always included: no frontmatter slice needed */).nodes.map((n) => [n.name, n]));
  return (
    <ul>
      <li>Hatsu plugin <strong>v{by.hatsu?.version}</strong>: {by.hatsu?.skillCount} skills, {by.hatsu?.agentCount} agents</li>
      <li>Nen <strong>v{by.nen?.version}</strong>: {by.nen?.verbCount} verbs; Hatsu pins <code>{d.nenDependency?.pinnedRef}</code> (minimum {d.nenDependency?.minimum})</li>
      <li>Bankai-Handbooks <strong>{by.handbooks?.version}</strong></li>
    </ul>
  );
}

export function NenPin() {
  const n = slice(useDocsData(), 'nenDependency', 'skills');
  return (
    <ul>
      <li><code>dependency.source</code>: <code>{n.source}</code></li>
      <li><code>dependency.minimum</code>: <code>{n.minimum}</code></li>
      <li><code>dependency.pinned_ref</code>: <code>{n.pinnedRef}</code></li>
      {n.bootstrapUrl ? <li><code>dependency.bootstrap.url</code>: <code>{n.bootstrapUrl}</code></li> : null}
      {n.bootstrapScriptSha256 ? <li><code>dependency.bootstrap.scriptSha256</code>: <code>{n.bootstrapScriptSha256}</code></li> : null}
    </ul>
  );
}

export function LeadAgent() {
  const d = useDocsData();
  const k = slice(d, 'allHatsuAgent', 'agents').nodes.find((a) => a.name === 'kurapika');
  if (!k) return null;
  return (
    <div id="agent-kurapika" className="scroll-mt-24">
      <h3 className="text-xl"><Name code={k.name} alias={k.alias} /></h3>
      <p>{k.description}</p>
      <Table cols={['s', 's', 'l', 'm']}>
        <thead><tr><th>Mode</th><th>Plain name</th><th>Lane</th><th>Where its work stops</th></tr></thead>
        <tbody>{(k.modes ?? []).map((m) => <tr key={m.mode}><td><code>{m.mode}</code></td><td>{m.alias}</td><InlineMd as="td" html={m.lane} /><InlineMd as="td" html={m.stops} /></tr>)}</tbody>
      </Table>
    </div>
  );
}

export function AgentRoster() {
  const d = useDocsData();
  const agents = slice(d, 'allHatsuAgent', 'agents').nodes.filter((a) => a.name !== 'kurapika');
  return (
    <ul className="not-prose grid gap-3 sm:grid-cols-2" data-testid="agent-roster">
      {agents.map((a) => (
        <li key={a.name} id={`agent-${a.name}`} className="surface scroll-mt-24 p-4" data-agent={a.name}>
          <h3 className="text-base font-semibold"><Name code={a.name} alias={a.alias} /></h3>
          <p className="mt-1 text-sm text-muted">{a.description}</p>
          {a.disciplineHtml ? <InlineMd as="p" className="mt-2 text-sm" html={a.disciplineHtml} /> : null}
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs text-muted">
            {a.raisedByHtml ? <><dt>raised by</dt><dd><InlineMd html={a.raisedByHtml} /></dd></> : null}
            {a.standingHtml ? <><dt>standing</dt><dd><InlineMd html={a.standingHtml} /></dd></> : null}
            {a.model ? <><dt>model tier alias</dt><dd><code>{a.model}</code></dd></> : null}
          </dl>
          <a href={`${siteConfig.github.hatsu}/blob/main/${a.path}`} rel="noopener" className="mt-2 inline-block font-mono text-xs text-accent">{a.path}</a>
        </li>
      ))}
    </ul>
  );
}

const GROUPS: Array<[string, string]> = [['session', 'Session'], ['turn-loop', 'Turn loop'], ['pr-side', 'PR side'], ['backlog', 'Backlog'], ['release-canon', 'Release and canon']];

export function SkillCatalogue() {
  const d = useDocsData();
  const hatsu = slice(d, 'allSourceRepo', 'skills').nodes.find((repo) => repo.name === 'hatsu');
  if (!hatsu?.commit) throw new Error('Skill catalogue needs the collected Hatsu commit');
  const proposed = Object.fromEntries(siteConfig.proposedRenames.map((r) => [r.from, r.to]));
  return (
    <div data-testid="skill-catalogue">
      {GROUPS.map(([id, label]) => {
        const skills = slice(d, 'allHatsuSkill', 'skills').nodes.filter((s) => s.group === id);
        if (!skills.length) return null;
        return (
          <section key={id} id={`group-${id}`} className="scroll-mt-24">
            <h3>{label} <span className="font-mono text-sm text-muted">· {skills.length}</span></h3>
            <ul className="not-prose grid gap-3">
              {skills.map((s) => (
                <li key={s.name} id={`skill-${s.name}`} className="surface scroll-mt-24 p-4" data-skill={s.name}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h4 className="text-base font-semibold"><Name code={s.name} alias={s.alias} proposed={proposed[s.name]} /></h4>
                    {s.gate ? <span className="font-mono text-xs text-muted">{t('docs.gate')}: {s.gate}</span> : null}
                  </div>
                  <p className="mt-1 text-sm">{s.description}</p>
                  <dl className="mt-2 grid gap-y-1 text-sm text-muted sm:grid-cols-[8rem_1fr] sm:gap-x-3">
                    {s.meaningHtml ? <><dt className="font-mono text-xs uppercase">{t('docs.meaning')}</dt><dd><InlineMd html={s.meaningHtml} /></dd></> : null}
                    {s.stepsHtml ? <><dt className="font-mono text-xs uppercase">{t('docs.runs')}</dt><dd><InlineMd html={s.stepsHtml} /></dd></> : null}
                    {s.prerequisitesHtml?.length ? <><dt className="font-mono text-xs uppercase">{t('docs.prerequisites')}</dt><dd>{s.prerequisitesHtml.map((h, i) => <InlineMd key={i} as="div" html={h} />)}</dd></> : null}
                    {s.calledByHtml ? <><dt className="font-mono text-xs uppercase">{t('docs.calledBy')}</dt><dd><InlineMd html={s.calledByHtml} /></dd></> : null}
                  </dl>
                  <details className="mt-2 text-xs text-muted"><summary className="cursor-pointer">frontmatter description, verbatim</summary><p className="mt-1">{s.frontmatterDescription}</p></details>
                  <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <a href={`${siteConfig.github.hatsu}/blob/${hatsu.commit}/${s.path}`} rel="noopener" className="inline-flex min-h-11 items-center font-mono text-xs text-accent">{s.path}</a>
                    {s.hasPage ? <Link to={`/docs/hatsu-guide/skills/${s.name}/`} className="inline-flex min-h-11 items-center font-mono text-xs text-accent" data-testid={`skill-page-link-${s.name}`}>{t('docs.skillPage')} →</Link> : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

export function GatesTable() {
  const d = useDocsData();
  return (
    <Table data-testid="gates-table" cols={['xs', 'xs', 'l', 'l']}>
      <thead><tr><th>Gate</th><th>Clause</th><th>What it is</th><th>Delegable?</th></tr></thead>
      <tbody>{slice(d, 'allHatsuGate', 'gates').nodes.map((g) => <tr key={g.gate}><td><strong>{g.gate.replace(/\*/g, '')}</strong></td><td><code>{g.clause}</code></td><InlineMd as="td" html={g.whatHtml} /><InlineMd as="td" html={g.delegableHtml} /></tr>)}</tbody>
    </Table>
  );
}

export function TiersTable() {
  const rows = slice(useDocsData(), 'allModelTier', 'tiers').nodes;
  return (
    <div className="model-matrix" data-testid="tiers-table">
      {rows.map(({ tier, role }) => {
        const id = `tier-${tier}`;
        return (
          <section key={tier} aria-labelledby={id}>
            <h3 id={id}><code>{tier}</code> <InlineMd as="span" html={role} /></h3>
            <table aria-labelledby={id}>
              <thead><tr><th scope="col">Surface</th><th scope="col">Model</th><th scope="col">Alias</th></tr></thead>
              <tbody>{matrix.providers.map(({ name, marker, tiers }) => {
                if (!Object.hasOwn(tiers, tier)) throw new Error(`Unknown model tier: ${tier}`);
                const model = tiers[tier as keyof typeof tiers];
                return (
                  <tr key={name}>
                    <th scope="row"><span aria-hidden="true">{marker}</span> {name}</th>
                    <td><strong>{model.display}</strong></td>
                    <td><code>{model.input}</code>{model.input === 'flash' && <small className="block text-muted">Persona only</small>}</td>
                  </tr>
                );
              })}</tbody>
            </table>
          </section>
        );
      })}
      <p className="text-sm text-muted">
        <a href={`${siteConfig.github.hatsu}/blob/${matrix.commit}/docs/DIRECT-MATRIX.md`}>Full model matrix</a>
        {' · '}Snapshot {matrix.asOf}
      </p>
    </div>
  );
}

export function ProfilesTable() {
  const d = useDocsData();
  return (
    <Table cols={['s', 'l', 'm', 's']}>
      <thead><tr><th>Profile</th><th>Per turn</th><th>Deferred to mukai</th><th>Report</th></tr></thead>
      <tbody>{slice(d, 'allRunProfile', 'profiles').nodes.map((r) => <tr key={r.profile}><td><code>{r.profile}</code></td><InlineMd as="td" html={r.perTurnHtml} /><InlineMd as="td" html={r.deferredHtml} /><td><code>{r.report}</code></td></tr>)}</tbody>
    </Table>
  );
}

export function HumanPhases() {
  const d = useDocsData();
  const skills = Object.fromEntries((d.allHatsuSkill?.nodes ?? []).map((s) => [s.name, s]));
  return (
    <Table data-testid="human-phases" cols={['s', 'l', 'l']}>
      <thead><tr><th>Phase</th><th>What it does</th><th>Why it is the human's</th></tr></thead>
      <tbody>{slice(d, 'allHumanPhase', 'phases').nodes.map((p) => { const name = p.phase.replace(/[^a-z-]/g, ''); const s = skills[name]; return <tr key={p.phase}><td>{s ? <Name code={s.name} alias={s.alias} /> : <strong>{p.phase}</strong>}</td><InlineMd as="td" html={p.whatHtml} /><InlineMd as="td" html={p.whyHtml} /></tr>; })}</tbody>
    </Table>
  );
}

export function ConfigFiles() {
  const d = useDocsData();
  return (
    <Table data-testid="config-files" cols={['s', 's', 'l', 's']}>
      <thead><tr><th>File</th><th>Lives in</th><th>Decides</th><th>Reference</th></tr></thead>
      <tbody>{slice(d, 'allConfigFile', 'config').nodes.map((c) => <tr key={c.file}><td><code>{c.file}</code></td><InlineMd as="td" html={c.livesIn} /><InlineMd as="td" html={c.decidesHtml} /><td><a href={`${siteConfig.github.hatsu}/blob/main/docs/config/${c.page}`} rel="noopener">{c.page}</a></td></tr>)}</tbody>
    </Table>
  );
}

export function NenVerbs() {
  const d = useDocsData();
  const verbs = slice(d, 'allNenVerb', 'verbs').nodes;
  const families = [...new Set(verbs.map((v) => v.family))];
  return (
    <div data-testid="nen-verbs">
      {families.map((f) => (
        <section key={f} id={`family-${f}`} className="scroll-mt-24">
          <h3><code>nen {f}</code></h3>
          <Table cols={['m', 'l', 'm', 'xs']}>
            <thead><tr><th>Verb</th><th>Purpose</th><th>Reads</th><th>--json</th></tr></thead>
            <tbody>{verbs.filter((v) => v.family === f).map((v) => <tr key={v.verb} id={`verb-${v.verb.replace(/\s+/g, '-')}`} className="scroll-mt-24"><td><code>{v.verb}</code></td><InlineMd as="td" html={v.purposeHtml} /><InlineMd as="td" html={v.readsHtml} /><td>{v.json}</td></tr>)}</tbody>
          </Table>
        </section>
      ))}
    </div>
  );
}

export function HandbookFamilies() {
  const d = useDocsData();
  return (
    <Table data-testid="handbook-families" cols={['m', 'l', 's']}>
      <thead><tr><th>Family</th><th>Where</th><th>Prefix</th></tr></thead>
      <tbody>{slice(d, 'allHandbookFamily', 'handbooks').nodes.map((f) => <tr key={f.where}><td>{f.family}</td><td><a href={`${siteConfig.github.handbooks}/blob/main/${f.where}`} rel="noopener"><code>{f.where}</code></a></td><td><code>{f.prefix}</code></td></tr>)}</tbody>
    </Table>
  );
}

export function UxRules() {
  const d = useDocsData();
  return <ul>{slice(d, 'allUxRule', 'ux').nodes.map((r) => <li key={r.ruleId}><code>{r.ruleId}</code> — {r.title}</li>)}</ul>;
}

export function Changelog({ repo }: { repo: 'hatsu' | 'nen' | 'handbooks' }) {
  const d = useDocsData();
  const entries = slice(d, 'allChangelogEntry', 'changelog').nodes.filter((e) => e.repo === repo);
  const source = slice(d, 'allSourceRepo', 'changelog').nodes.find((s) => s.name === repo);
  if (!source?.ref) throw new Error(`changelog source ref missing for ${repo}`);
  const changelogUrl = `${siteConfig.github[repo]}/blob/${source.ref}/CHANGELOG.md`;
  return (
    <div data-testid={`changelog-${repo}`}>
      {entries.map((e, i) => (
        <section key={`${e.title}-${i}`} className="mb-6">
          <h3 className="flex flex-wrap items-baseline gap-2"><span>{e.version ?? e.title}</span>{e.date ? <span className="font-mono text-sm text-muted">{e.date}</span> : null}</h3>
          {e.title !== e.version ? <p className="text-sm text-muted">{e.title}</p> : null}
          <ul>{e.bullets.map((b, j) => <InlineMd key={j} as="li" html={b} />)}</ul>
          {e.truncated ? <p className="text-sm text-muted">… more in <a href={changelogUrl} rel="noopener">CHANGELOG.md</a></p> : null}
        </section>
      ))}
      <p className="text-sm text-muted">Showing the latest {entries.length} sections. The full history is <a href={changelogUrl} rel="noopener">CHANGELOG.md</a>.</p>
    </div>
  );
}

export const docsComponents = { table: Table, pre: Pre, Snippet, SkillCatalogue, AgentRoster, LeadAgent, GatesTable, TiersTable, ProfilesTable, HumanPhases, ConfigFiles, NenVerbs, HandbookFamilies, UxRules, Changelog, Versions, NenPin, SourceStamp, Name, Badge, Mark, InlineMd };
