import * as React from 'react';
import { graphql, Link, type HeadFC, type PageProps } from 'gatsby';
import { Layout } from '@/features/shell/Layout';
import { Seo } from '@/features/shell/Seo';
import { DOCS_NAV, docPath } from '@/features/docs/DocsNav';
import { DocsSearch } from '@/features/docs/Search';
import { t } from '@/library/i18n';

export type HandbookDocData = {
  handbookDoc: {
    slug: string;
    path: string;
    title: string;
    category: string;
    stackId: string | null;
    sectionLabel: string;
    sourceUrl: string;
    html: string;
    toc: Array<{ id: string; title: string }>;
    excerpt: string | null;
    prevSlug: string | null;
    prevTitle: string | null;
    nextSlug: string | null;
    nextTitle: string | null;
  };
  handbooksReference: {
    version: string;
    commit: string;
    sourceRef: string;
  };
};

const REF_BASE = '/docs/handbooks/reference';
const refDocPath = (slug: string) => `${REF_BASE}/${slug}/`;

const HandbookDocPage: React.FC<PageProps<HandbookDocData>> = ({ data }) => {
  const doc = data.handbookDoc;
  const ref = data.handbooksReference;
  const toc = doc.toc ?? [];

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
                    partiallyActive={d.slug === 'handbooks/reference'}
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
          <nav aria-label="Breadcrumb" className="mb-3 font-mono text-xs text-muted" data-testid="handbook-doc-breadcrumb">
            <Link to="/docs/handbooks/" className="text-accent">Handbooks</Link>
            <span aria-hidden="true"> / </span>
            <Link to={`${REF_BASE}/`} className="text-accent">Reference</Link>
            {doc.stackId ? (
              <>
                <span aria-hidden="true"> / </span>
                <Link to={`${REF_BASE}/#stack-${doc.stackId}`} className="text-accent">{doc.stackId}</Link>
              </>
            ) : null}
          </nav>

          <p className="mb-1 font-mono text-xs uppercase tracking-wide text-muted">{doc.sectionLabel}</p>
          <h1 className="text-3xl font-semibold sm:text-4xl">{doc.title}</h1>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-muted" data-testid="handbook-doc-meta">
            <span>
              <code>{doc.path}</code>
            </span>
            <span>
              {ref.version} ({ref.commit.slice(0, 10)})
            </span>
            <a href={doc.sourceUrl} rel="noopener" className="text-accent">
              View source on GitHub
            </a>
          </div>

          <div
            className="mt-8"
            data-testid="handbook-doc-body"
            dangerouslySetInnerHTML={{ __html: doc.html }}
          />

          <nav aria-label="Document navigation" className="not-prose mt-12 grid gap-3 border-t border-line pt-6 sm:grid-cols-2">
            {doc.prevSlug ? (
              <Link to={refDocPath(doc.prevSlug)} className="surface block min-h-11 p-3 text-sm no-underline hover:border-accent">
                <span className="block font-mono text-xs text-muted">Previous</span>
                <span className="text-text">{doc.prevTitle}</span>
              </Link>
            ) : <span />}
            {doc.nextSlug ? (
              <Link to={refDocPath(doc.nextSlug)} className="surface block min-h-11 p-3 text-right text-sm no-underline hover:border-accent">
                <span className="block font-mono text-xs text-muted">Next</span>
                <span className="text-text">{doc.nextTitle}</span>
              </Link>
            ) : <span />}
          </nav>
        </main>

        {toc.length ? (
          <nav aria-label={t('docs.onThisPage')} className="hidden lg:sticky lg:top-20 lg:block lg:self-start">
            <p className="font-mono text-xs uppercase tracking-wide text-muted">{t('docs.onThisPage')}</p>
            <ul className="mt-2 space-y-2 text-sm">
              {toc.map((i) => (
                <li key={i.id}>
                  <a href={`#${i.id}`} className="inline-flex min-h-11 items-center text-muted no-underline hover:text-text">
                    {i.title}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        ) : null}
      </div>
    </Layout>
  );
};

export default HandbookDocPage;

export const Head: HeadFC<HandbookDocData> = ({ data }) => (
  <Seo
    title={`${data.handbookDoc.title} · Handbooks`}
    description={data.handbookDoc.excerpt || `${data.handbookDoc.path} from Bankai-Handbooks ${data.handbooksReference.version}.`}
    pathname={refDocPath(data.handbookDoc.slug)}
  />
);

export const query = graphql`
  query HandbookDocPage($id: String!) {
    handbookDoc(id: { eq: $id }) {
      slug
      path
      title
      category
      stackId
      sectionLabel
      sourceUrl
      html
      toc {
        id
        title
      }
      excerpt
      prevSlug
      prevTitle
      nextSlug
      nextTitle
    }
    handbooksReference {
      version
      commit
      sourceRef
    }
  }
`;
