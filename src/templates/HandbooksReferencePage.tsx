import * as React from 'react';
import { graphql, Link, type HeadFC, type PageProps } from 'gatsby';
import { siteConfig } from '@config';
import { Layout, useSourceVersions } from '@/features/shell/Layout';
import { Seo } from '@/features/shell/Seo';
import { DOCS_NAV, docPath } from '@/features/docs/DocsNav';
import { DocsSearch } from '@/features/docs/Search';
import { Table } from '@/features/docs/DocsComponents';
import { Badge } from '@/design/Badge';
import { t } from '@/library/i18n';

export type ReferenceFile = {
  path: string;
  name: string;
  slug: string;
  title: string;
  sourceUrl: string;
};

export type ReferenceStack = {
  id: string;
  label: string;
  prefix: string;
  available: boolean;
  reason: string | null;
  overviewFiles: ReferenceFile[];
  ruleFiles: ReferenceFile[];
};

export type StackMatrixInfo = {
  path: string;
  available: boolean;
  reason: string | null;
  slug: string | null;
  title: string;
  sourceUrl: string;
  scenarios: Array<{ scenarioId: string; platform: string; handbook: string; scaffoldIds: string }>;
};

export type PortsInfo = {
  available: boolean;
  reason: string | null;
  index: { path: string; slug: string; title: string; sourceUrl: string } | null;
  pairs: Array<{ from: string; to: string; path: string; name: string; slug: string | null; title: string; sourceUrl: string; available?: boolean; reason?: string | null }>;
};

export type MetaDocInfo = {
  path: string;
  title: string;
  description: string;
  slug: string | null;
  sourceUrl: string;
  available: boolean;
  reason: string | null;
};

export type MissingFileInfo = {
  path: string;
  category: string;
  reason: string;
};

export type HandbooksReferenceData = {
  handbooksReference: {
    version: string;
    commit: string;
    readAt: string;
    repoUrl: string | null;
    sourceRef: string;
    docCount: number;
    stacksJson: string;
    stackMatrixJson: string;
    portsJson: string;
    metaDocsJson: string;
    missingFilesJson: string;
  };
  allHandbookFamily: {
    nodes: Array<{
      family: string;
      where: string;
      prefix: string;
      slug: string | null;
      anchor: string | null;
      available: boolean | null;
      reason: string | null;
    }>;
  };
};

const REF_BASE = '/docs/handbooks/reference';
const refDocPath = (slug: string) => `${REF_BASE}/${slug}/`;

const HandbooksReferencePage: React.FC<PageProps<HandbooksReferenceData>> = ({ data }) => {
  const { hatsu } = useSourceVersions();
  const ref = data.handbooksReference;
  const repoUrl = ref.repoUrl || siteConfig.github.handbooks;
  const families = data.allHandbookFamily.nodes;
  const stacks = JSON.parse(ref.stacksJson || '[]') as ReferenceStack[];
  const stackMatrix = JSON.parse(ref.stackMatrixJson || 'null') as StackMatrixInfo | null;
  const ports = JSON.parse(ref.portsJson || 'null') as PortsInfo | null;
  const metaDocs = JSON.parse(ref.metaDocsJson || '[]') as MetaDocInfo[];
  const missingFiles = JSON.parse(ref.missingFilesJson || '[]') as MissingFileInfo[];

  const toc = [
    { url: '#rule-families', title: 'Rule families' },
    { url: '#stack-rules', title: 'Per-stack rules' },
    { url: '#stack-matrix', title: 'Stack matrix' },
    { url: '#ports', title: 'Port rulings' },
    { url: '#hatsu-rulebooks', title: 'Hatsu rulebooks' },
    { url: '#provenance-and-redaction', title: 'Provenance & redaction' },
  ];

  return (
    <Layout main={false}>
      <div className="container-x grid max-w-[100rem] gap-10 py-10 lg:grid-cols-[14rem_minmax(0,1fr)_12rem]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <DocsSearch />
          <nav aria-label="Docs" className="mt-4" data-testid="docs-nav">
            <ul className="flex flex-row flex-wrap gap-1 lg:flex-col">
              {DOCS_NAV.map((d) => (
                <li key={d.slug}>
                  <Link
                    to={docPath(d.slug)}
                    activeClassName="text-accent border-accent"
                    className="block min-h-11 rounded-md border border-transparent px-3 py-2 text-sm text-muted no-underline hover:text-text"
                  >
                    {d.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>

        <main id="main" className="prose-site min-w-0">
          <nav aria-label="Breadcrumb" className="mb-3 font-mono text-xs text-muted">
            <Link to="/docs/handbooks/" className="text-accent">Handbooks</Link>
            <span aria-hidden="true"> / </span>
            <span>Reference</span>
          </nav>

          <h1 className="text-3xl font-semibold sm:text-4xl">Handbooks reference</h1>
          <p className="mt-2 text-lg text-muted">
            Generated directly from <code>zheref/bankai-handbooks</code> — all {families.length} rule families, per-stack rule files, the stack matrix, directed port pairs, and governance references.
          </p>
          <p className="mt-3 font-mono text-xs text-muted" data-testid="handbooks-ref-stamp">
            {t('docs.readAt')}: handbooks {ref.commit.slice(0, 10)} ({ref.version}) · {ref.docCount} generated pages ·{' '}
            <a href={`${repoUrl}/tree/${ref.sourceRef}`} rel="noopener" className="text-accent">
              source tree
            </a>
          </p>

          {missingFiles.length > 0 ? (
            <div className="surface my-6 p-4" role="status" data-testid="handbooks-missing-notice">
              <p className="mb-1 text-sm font-semibold">
                <Badge kind="tbd">Partial pin</Badge>{' '}
                {missingFiles.length} expected file(s) are not in this pinned release yet:
              </p>
              <ul className="mb-0 text-sm text-muted">
                {missingFiles.map((m) => (
                  <li key={m.path}>
                    <code>{m.path}</code> — {m.reason}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <section id="rule-families" className="scroll-mt-24">
            <h2>Rule families ({families.length})</h2>
            <Table data-testid="reference-families" cols={['m', 'l', 's']}>
              <thead>
                <tr>
                  <th>Family</th>
                  <th>Document</th>
                  <th>Prefix</th>
                </tr>
              </thead>
              <tbody>
                {families.map((f) => (
                  <tr key={f.where}>
                    <td>{f.family}</td>
                    <td>
                      {f.slug ? (
                        <Link to={refDocPath(f.slug)}>
                          <code>{f.where}</code>
                        </Link>
                      ) : f.anchor ? (
                        <a href={`#${f.anchor}`}>
                          <code>{f.where}</code>
                        </a>
                      ) : f.available === false ? (
                        <span className="text-muted">
                          <code>{f.where}</code> ({f.reason ?? 'Not in this pinned release yet'})
                        </span>
                      ) : (
                        <a href={`${repoUrl}/blob/${ref.sourceRef}/${f.where}`} rel="noopener">
                          <code>{f.where}</code>
                        </a>
                      )}
                    </td>
                    <td>
                      <code>{f.prefix}</code>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </section>

          <section id="stack-rules" className="scroll-mt-24">
            <h2>Per-stack rule index</h2>
            <div className="space-y-8" data-testid="reference-stacks">
              {stacks.map((stack) => (
                <section key={stack.id} id={`stack-${stack.id}`} className="scroll-mt-24" data-stack={stack.id}>
                  <h3 className="flex flex-wrap items-baseline gap-2">
                    <code>{stack.id}</code>
                    <span className="text-sm font-normal text-muted">
                      {stack.label} · <code>{stack.prefix}</code>
                    </span>
                  </h3>

                  {!stack.available ? (
                    <p className="text-sm text-muted">
                      <Badge kind="tbd">{stack.reason ?? 'Not in this pinned release yet'}</Badge>
                    </p>
                  ) : (
                    <>
                      {stack.overviewFiles.length > 0 ? (
                        <ul className="not-prose mb-4 flex flex-wrap gap-2">
                          {stack.overviewFiles.map((f) => (
                            <li key={f.path}>
                              <Link
                                to={refDocPath(f.slug)}
                                className="surface inline-flex min-h-11 items-center gap-2 px-3 py-2 text-sm text-text no-underline hover:border-accent"
                              >
                                <code className="text-accent">{f.name}</code>
                                <span className="text-muted">{f.title}</span>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : null}

                      {stack.ruleFiles.length > 0 ? (
                        <Table cols={['m', 'l', 'xs']}>
                          <thead>
                            <tr>
                              <th>Rule file</th>
                              <th>Title</th>
                              <th>Source</th>
                            </tr>
                          </thead>
                          <tbody>
                            {stack.ruleFiles.map((f) => (
                              <tr key={f.path}>
                                <td>
                                  <Link to={refDocPath(f.slug)}>
                                    <code>{f.name}</code>
                                  </Link>
                                </td>
                                <td>{f.title}</td>
                                <td>
                                  <a href={f.sourceUrl} rel="noopener" className="font-mono text-xs">
                                    GitHub
                                  </a>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </Table>
                      ) : null}
                    </>
                  )}
                </section>
              ))}
            </div>
          </section>

          <section id="stack-matrix" className="scroll-mt-24" data-testid="reference-stack-matrix">
            <h2>Stack matrix</h2>
            {stackMatrix?.available && stackMatrix.slug ? (
              <>
                <p>
                  Full scenario registry:{' '}
                  <Link to={refDocPath(stackMatrix.slug)}>
                    <code>{stackMatrix.path}</code>
                  </Link>{' '}
                  (
                  <a href={stackMatrix.sourceUrl} rel="noopener">
                    GitHub source
                  </a>
                  ).
                </p>
                {stackMatrix.scenarios.length > 0 ? (
                  <Table cols={['s', 'l', 'm', 's']}>
                    <thead>
                      <tr>
                        <th>Scenario</th>
                        <th>Platform · UI · Language</th>
                        <th>Stack handbook</th>
                        <th>Scaffold IDs</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stackMatrix.scenarios.map((s) => (
                        <tr key={s.scenarioId}>
                          <td>
                            <a href={`#stack-${s.scenarioId}`}>
                              <code>{s.scenarioId}</code>
                            </a>
                          </td>
                          <td>{s.platform}</td>
                          <td>{s.handbook}</td>
                          <td>
                            <code>{s.scaffoldIds}</code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                ) : null}
              </>
            ) : (
              <p className="text-sm text-muted">
                <code>handbooks/stack-matrix.md</code> — {stackMatrix?.reason ?? 'Not in this pinned release yet'}.
              </p>
            )}
          </section>

          <section id="ports" className="scroll-mt-24" data-testid="reference-ports">
            <h2>Port rulings</h2>
            {ports?.available ? (
              <>
                {ports.index ? (
                  <p>
                    Pair manifest:{' '}
                    <Link to={refDocPath(ports.index.slug)}>
                      <code>{ports.index.path}</code>
                    </Link>{' '}
                    (
                    <a href={ports.index.sourceUrl} rel="noopener">
                      GitHub source
                    </a>
                    ).
                  </p>
                ) : null}
                <Table cols={['s', 's', 'l', 'xs']}>
                  <thead>
                    <tr>
                      <th>From</th>
                      <th>To</th>
                      <th>Pair file</th>
                      <th>Source</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ports.pairs.map((p) => (
                      <tr key={p.path}>
                        <td>
                          <code>{p.from}</code>
                        </td>
                        <td>
                          <code>{p.to}</code>
                        </td>
                        <td>
                          {p.slug ? (
                            <Link to={refDocPath(p.slug)}>
                              <code>{p.name}</code>
                            </Link>
                          ) : (
                            <span className="text-muted">
                              <code>{p.name}</code> ({p.reason ?? 'Not in this pinned release yet'})
                            </span>
                          )}
                        </td>
                        <td>
                          <a href={p.sourceUrl} rel="noopener" className="font-mono text-xs">
                            GitHub
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </>
            ) : (
              <p className="text-sm text-muted">
                <code>handbooks/ports/</code> — {ports?.reason ?? 'Not in this pinned release yet'}.
              </p>
            )}
          </section>

          <section id="hatsu-rulebooks" className="scroll-mt-24" data-testid="reference-hatsu">
            <h2>Hatsu rulebooks</h2>
            <p>Read the rules that govern a session in Hatsu v{hatsu.version}.</p>
            <ul>
              {[
                ['ROSTER.md', 'Look up the roles and rulings behind a decision.'],
                ['WORKFLOW.md', 'Follow a change from the first request to the merge decision.'],
                ['PROCESS.md', 'Check the procedures each role follows while working on a change.'],
              ].map(([file, purpose]) => (
                <li key={file}>
                  <a href={`${siteConfig.github.hatsu}/blob/${hatsu.commit}/docs/${file}`} rel="noopener">
                    <code>docs/{file}</code>
                  </a>{' '}{purpose}
                </li>
              ))}
            </ul>
          </section>

          <section id="provenance-and-redaction" className="scroll-mt-24" data-testid="reference-meta">
            <h2>Provenance, redaction &amp; manifests</h2>
            <Table cols={['m', 'l', 'xs']}>
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Scope</th>
                  <th>Source</th>
                </tr>
              </thead>
              <tbody>
                {metaDocs.map((m) => (
                  <tr key={m.path}>
                    <td>
                      {m.available && m.slug ? (
                        <Link to={refDocPath(m.slug)}>
                          <code>{m.path}</code>
                        </Link>
                      ) : (
                        <span className="text-muted">
                          <code>{m.path}</code> ({m.reason ?? 'Not in this pinned release yet'})
                        </span>
                      )}
                    </td>
                    <td>{m.description}</td>
                    <td>
                      <a href={m.sourceUrl} rel="noopener" className="font-mono text-xs">
                        GitHub
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </section>
        </main>

        <nav aria-label={t('docs.onThisPage')} className="hidden lg:sticky lg:top-20 lg:block lg:self-start">
          <p className="font-mono text-xs uppercase tracking-wide text-muted">{t('docs.onThisPage')}</p>
          <ul className="mt-2 space-y-2 text-sm">
            {toc.map((i) => (
              <li key={i.url}>
                <a href={i.url} className="inline-flex min-h-11 items-center text-muted no-underline hover:text-text">
                  {i.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </Layout>
  );
};

export default HandbooksReferencePage;

export const Head: HeadFC<HandbooksReferenceData> = ({ data }) => (
  <Seo
    title="Handbooks reference"
    description={`Generated reference for Bankai-Handbooks ${data.handbooksReference.version}: all rule families, per-stack rule files, stack matrix, port rulings, MIGRATION and PUBLIC-REDACTION.`}
    pathname={`${REF_BASE}/`}
  />
);

export const query = graphql`
  query HandbooksReferencePage {
    handbooksReference {
      version
      commit
      readAt
      repoUrl
      sourceRef
      docCount
      stacksJson
      stackMatrixJson
      portsJson
      metaDocsJson
      missingFilesJson
    }
    allHandbookFamily(sort: { order: ASC }) {
      nodes {
        family
        where
        prefix
        slug
        anchor
        available
        reason
      }
    }
  }
`;
