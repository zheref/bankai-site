import * as React from 'react';
import { Link } from 'gatsby';
import { t } from '@/library/i18n';
import { Section } from '@/design/Section';
import { Card } from '@/design/Card';

const PERSONAS = [
  { id: 'gon', href: '/docs/personas/gon/' },
  { id: 'killua', href: '/docs/personas/killua/' },
  { id: 'kurapika', href: '/docs/personas/kurapika/' },
] as const;

const DIFFS = ['writes', 'pr', 'merge', 'debug'] as const;

export function PersonasFragment() {
  return (
    <Section id="personas" title={t('personas.title')} lead={t('personas.lead')}>
      <ul className="grid gap-4 lg:grid-cols-3">
        {PERSONAS.map((persona) => (
          <Card key={persona.id} as="li" className="flex flex-col gap-3" data-persona={persona.id}>
            <p className="font-mono text-xs uppercase tracking-wide text-muted">{t(`personas.${persona.id}.mode`)}</p>
            <h3 className="text-lg font-semibold">{t(`personas.${persona.id}.name`)}</h3>
            <p className="text-muted">{t(`personas.${persona.id}.text`)}</p>
            <Link to={persona.href} className="mt-auto inline-flex min-h-11 items-center text-sm font-medium text-accent">
              {t(`personas.${persona.id}.link`)}
            </Link>
          </Card>
        ))}
      </ul>
      <div className="table-scroll mt-8" tabIndex={0}>
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm" data-testid="persona-differences">
          <caption className="mb-3 text-left text-base font-semibold text-text">{t('personas.diffTitle')}</caption>
          <thead>
            <tr className="border-b border-line">
              <th className="py-2 pr-3 font-medium">{t('personas.diffCol')}</th>
              <th className="py-2 pr-3 font-medium">{t('personas.gon.name')}</th>
              <th className="py-2 pr-3 font-medium">{t('personas.killua.name')}</th>
              <th className="py-2 font-medium">{t('personas.kurapika.name')}</th>
            </tr>
          </thead>
          <tbody>
            {DIFFS.map((row) => (
              <tr key={row} className="border-b border-line align-top">
                <th className="py-3 pr-3 font-medium">{t(`personas.diff.${row}.label`)}</th>
                <td className="py-3 pr-3 text-muted">{t(`personas.diff.${row}.gon`)}</td>
                <td className="py-3 pr-3 text-muted">{t(`personas.diff.${row}.killua`)}</td>
                <td className="py-3 text-muted">{t(`personas.diff.${row}.kurapika`)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-6">
        <Link to="/docs/personas/" className="inline-flex min-h-11 items-center text-sm font-medium text-accent">{t('personas.overview')}</Link>
      </p>
    </Section>
  );
}
