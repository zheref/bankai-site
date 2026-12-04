import * as React from 'react';
import { graphql, Link, type HeadFC, type PageProps } from 'gatsby';
import { Layout } from '@/features/shell/Layout';
import { Seo } from '@/features/shell/Seo';
import { DOCS_NAV, docPath } from '@/features/docs/DocsNav';
import { DocsSearch } from '@/features/docs/Search';
import { DocsDataContext, type DocsData } from '@/features/docs/DocsComponents';
import { SkillDetailFragment, SKILL_TOC, skillPath, type SkillNode } from '@/features/docs/SkillDetailFragment';
import { t } from '@/library/i18n';

type Data = DocsData & {
  hatsuSkill: SkillNode;
  allHatsuSkill: { nodes: Array<{ name: string; alias: string | null; hasPage: boolean | null }> };
};

const SkillPage: React.FC<PageProps<Data>> = ({ data }) => {
  const { hatsuSkill, allHatsuSkill, allSourceRepo } = data;
  const hatsuRepo = allSourceRepo?.nodes.find((r) => r.name === 'hatsu');
  const sourceRef = hatsuRepo?.ref ?? 'main';
  const skillIndex = Object.fromEntries(allHatsuSkill.nodes.map((s) => [s.name, { alias: s.alias, hasPage: s.hasPage }]));

  return (
    <Layout main={false}>
      <div className="container-x grid gap-10 py-10 lg:grid-cols-[14rem_1fr_12rem]">
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <DocsSearch />
          <nav aria-label="Docs" className="mt-4" data-testid="docs-nav">
            <ul className="flex flex-row flex-wrap gap-1 lg:flex-col">
              {DOCS_NAV.map((d) => (
                <li key={d.slug}>
                  <Link
                    to={docPath(d.slug)}
                    activeClassName="text-accent border-accent"
                    className={`block min-h-11 rounded-md border px-3 py-2 text-sm no-underline hover:text-text ${d.slug === 'hatsu-guide' ? 'border-accent text-accent' : 'border-transparent text-muted'}`}
                  >
                    {d.title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </aside>
        <main id="main" className="prose-site min-w-0">
          <DocsDataContext.Provider value={{ allSourceRepo }}>
            <SkillDetailFragment skill={hatsuSkill} sourceRef={sourceRef} skillIndex={skillIndex} />
          </DocsDataContext.Provider>
        </main>
        <nav aria-label={t('docs.onThisPage')} className="hidden lg:sticky lg:top-20 lg:block lg:self-start">
          <p className="font-mono text-xs uppercase tracking-wide text-muted">{t('docs.onThisPage')}</p>
          <ul className="mt-2 space-y-2 text-sm">
            {SKILL_TOC.map((i) => (
              <li key={i.url}>
                <a href={i.url} className="inline-flex min-h-11 items-center text-muted no-underline hover:text-text">{i.title}</a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </Layout>
  );
};

export default SkillPage;

export const Head: HeadFC<Data> = ({ data }) => {
  const s = data.hatsuSkill;
  const title = s.alias ? `${s.name} (${s.alias})` : s.name;
  return <Seo title={title} description={s.description ?? undefined} pathname={skillPath(s.name)} />;
};

export const query = graphql`
  query SkillPage($name: String!) {
    hatsuSkill(name: { eq: $name }) {
      name
      alias
      description
      gate
      group
      frontmatterDescription
      meaningHtml
      stepsHtml
      calledByHtml
      prerequisitesHtml
      runsHtml
      workflowNames
      path
      hasPage
      skillDoc {
        title
        nature
        whenToUse
        invocationCode
        invocationHtml
        arguments { token required description }
        examples { title command commandHtml output outputHtml outcome sourceRef }
        noExampleNote
        relatedSkills { name reason }
        referencedSkills
        limits
      }
    }
    allHatsuSkill(sort: { order: ASC }) {
      nodes { name alias hasPage }
    }
    allSourceRepo {
      nodes { name ref version commit readAt skillCount agentCount verbCount }
    }
  }
`;
