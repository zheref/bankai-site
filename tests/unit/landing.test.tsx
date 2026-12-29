import * as React from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { generated } from '../helpers/generated';
import { buildStaticData, mockStaticQuery } from '../helpers/staticQuery';
import names from '@/data/names.json';
import { HeroFragment } from '@/features/landing/HeroFragment';
import { PersonasFragment } from '@/features/landing/PersonasFragment';
import { ProblemFragment } from '@/features/landing/ProblemFragment';
import { LayersFragment } from '@/features/landing/LayersFragment';
import { StagesFragment } from '@/features/landing/StagesFragment';
import { ArchitectureFragment } from '@/features/landing/ArchitectureFragment';
import { QuickStartFragment } from '@/features/landing/QuickStartFragment';
import { OssVsCloudFragment } from '@/features/landing/OssVsCloudFragment';
import { SupportFragment } from '@/features/landing/SupportFragment';
import { FaqFragment } from '@/features/landing/FaqFragment';
import { Layout } from '@/features/shell/Layout';
import { HERO_FLOW } from '@/features/landing/terminalFlow';
import { STAGES } from '@/features/landing/stages';
import IndexPage from '@/pages/index';
import ServicesPage from '@/pages/services';
import NotFound from '@/pages/404';
import PricingPage from '@/templates/PricingPage';

beforeAll(async () => { await mockStaticQuery(); });

const pageProps = {} as unknown as Parameters<typeof IndexPage>[0];

describe('HeroFragment', () => {
  it('renders the tagline as the h1 and the one-line promise above it', () => {
    render(<HeroFragment />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Agents do the work. You hold the gates.');
    expect(screen.getByText('Agentic delivery that stops at your gates.')).toBeInTheDocument();
  });
  it('links Get started to the docs quick start and Star to the hatsu repository', () => {
    render(<HeroFragment />);
    expect(screen.getByTestId('cta-start')).toHaveAttribute('href', '/docs/getting-started/');
    expect(screen.getByRole('link', { name: /Star on GitHub/ })).toHaveAttribute('href', 'https://github.com/zheref/hatsu');
  });
  it('shows the whole terminal flow, every command from the docs spelling', () => {
    const { container } = render(<HeroFragment />);
    expect(container.querySelectorAll('.term-line')).toHaveLength(HERO_FLOW.length);
    for (const cmd of ['/kurapika', '/hatsu:aka', '/hatsu:mukai', '/hatsu:en on HA#12']) expect(container.textContent).toContain(cmd);
  });
});

describe('PersonasFragment', () => {
  it('features Gon, Killua and Kurapika with profile links and a differences strip', () => {
    render(<PersonasFragment />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Three lifecycle personas, three ways to ship');
    expect(screen.getByRole('link', { name: 'Gon profile' })).toHaveAttribute('href', '/docs/personas/gon/');
    expect(screen.getByRole('link', { name: 'Killua profile' })).toHaveAttribute('href', '/docs/personas/killua/');
    expect(screen.getByRole('link', { name: 'Kurapika profile' })).toHaveAttribute('href', '/docs/personas/kurapika/');
    const strip = screen.getByTestId('persona-differences');
    expect(strip).toHaveTextContent('Who writes code');
    expect(strip).toHaveTextContent('PR and CI');
    expect(strip).toHaveTextContent('Local main merge');
    expect(strip).toHaveTextContent('Quick debug');
    expect(strip).toHaveTextContent('mangekyo');
    expect(screen.getByRole('link', { name: 'Lifecycle persona docs' })).toHaveAttribute('href', '/docs/personas/');
  });
});

describe('ProblemFragment and LayersFragment', () => {
  it('states the problem from the positioning doc', () => {
    render(<ProblemFragment />);
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Agents are fast; lifecycles are messy.');
  });
  it('lists the three live parts with versions and the two coming-later parts', () => {
    render(<LayersFragment />);
    expect(screen.getByRole('heading', { name: 'Nen' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Hatsu' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bankai-Handbooks' })).toBeInTheDocument();
    expect(screen.getAllByText('Coming later')).toHaveLength(2);
    expect(screen.getAllByText(/^v\d/).length).toBeGreaterThanOrEqual(3);
  });
  it('quotes the live skill and agent counts in the Hatsu card', () => {
    render(<LayersFragment />);
    const hatsu = generated<{ skillCount: number; agentCount: number }>('hatsu.json');
    expect(screen.getByText(new RegExp(`${hatsu.skillCount >= 60 ? '60\\+' : hatsu.skillCount} skills, ${hatsu.agentCount} agents`))).toBeInTheDocument();
  });
});

describe('StagesFragment', () => {
  it('renders the eight stages in order, each Available because every skill exists', () => {
    const { container } = render(<StagesFragment />);
    const cards = container.querySelectorAll('[data-stage]');
    expect([...cards].map((c) => c.getAttribute('data-stage'))).toEqual(STAGES.map((s) => s.id));
    expect([...cards].every((c) => c.getAttribute('data-status') === 'available')).toBe(true);
  });
  it('names every skill by code name plus alias, linking into the Hatsu guide', () => {
    render(<StagesFragment />);
    const aka = screen.getByRole('link', { name: /^aka · push$/ });
    expect(aka).toHaveAttribute('href', '/docs/hatsu-guide/#skill-aka');
    expect(screen.getByRole('link', { name: /^getsuga · release$/ })).toBeInTheDocument();
  });
  it('covers every skill STAGES names with an alias from the names map', () => {
    for (const s of STAGES) for (const n of s.skills) expect((names.skills as Record<string, { alias: string }>)[n]?.alias, n).toBeTruthy();
  });
});

describe('ArchitectureFragment', () => {
  it('starts with Hatsu selected and shows its detail', () => {
    render(<ArchitectureFragment />);
    expect(screen.getByRole('button', { name: /Hatsu/ })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/The governance harness/)).toBeInTheDocument();
  });
  it('selects a gate and renders its clause and delegability', () => {
    render(<ArchitectureFragment />);
    fireEvent.click(screen.getByRole('button', { name: /^G3/ }));
    const panel = screen.getByRole('heading', { level: 3, name: /G3/ });
    expect(panel).toHaveTextContent('CON-6');
    expect(screen.getByText('Delegable?')).toBeInTheDocument();
  });
  it('marks the Cloud tier and the Library as not live', () => {
    render(<ArchitectureFragment />);
    expect(screen.getByRole('button', { name: /Cloud tier/ })).toHaveTextContent('Coming later');
    expect(screen.getByRole('button', { name: /Bankai-Library/ })).toHaveTextContent('Roadmap');
    fireEvent.click(screen.getByRole('button', { name: /Bankai-Library/ }));
    expect(screen.getByText(/Not created yet/)).toBeInTheDocument();
  });
});


/** Live flag arguments in a shell command: uncommented lines only, standalone flags only. */
function uncommentedCommandLines(command: string): string[] {
  return command.split(/\n/).flatMap((line) => {
    const trimmed = line.trimStart();
    if (!trimmed || trimmed.startsWith('#')) return [];
    const comment = line.search(/\s#/);
    const live = (comment === -1 ? line : line.slice(0, comment)).trimEnd();
    return live ? [live] : [];
  });
}

function commandFlagArguments(command: string, flag: string): string[] {
  const escaped = flag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`(?:^|[\\s])${escaped}[ \\t]+(\\S+)`, 'g');
  const args: string[] = [];
  for (const line of uncommentedCommandLines(command)) {
    for (const match of line.matchAll(pattern)) {
      if (match[1] !== undefined) args.push(match[1]);
    }
  }
  return args;
}

function expectSingleFlagArgument(command: string, flag: string, expected: string) {
  expect(commandFlagArguments(command, flag)).toEqual([expected]);
}

function bootstrapCommand(figure: Element | null): string {
  return figure?.querySelector('code')?.textContent ?? '';
}

function fixtureFor(collectedRef: string, collectedMinimum: string) {
  return {
    fixtureRef: collectedRef === 'v0.0.0-fixture' ? 'v0.0.0-fixture-alt' : 'v0.0.0-fixture',
    fixtureMinimum: collectedMinimum === '0.0-fixture' ? '0.0-fixture-alt' : '0.0-fixture',
  };
}

function rebuildBootstrapSnippet(data: ReturnType<typeof buildStaticData>, fixtureRef: string, fixtureMinimum: string) {
  data.nenDependency = { ...data.nenDependency, minimum: fixtureMinimum, pinnedRef: fixtureRef };
  const bootstrapCode = `curl -fsSL https://raw.githubusercontent.com/zheref/nen/${fixtureRef}/bootstrap/nen.sh -o nen-bootstrap.sh\nbash nen-bootstrap.sh --ref ${fixtureRef}`;
  data.allSnippet.nodes = data.allSnippet.nodes.map((node) => (
    node.key === 'nen-bootstrap'
      ? { ...node, code: bootstrapCode, html: `<pre><code>${bootstrapCode}</code></pre>`, source: `nen:README.md § Install, with the ref hatsu pins (nen/contract.json dependency.pinned_ref = ${fixtureRef})` }
      : node
  ));
  return data;
}

function expectRebuiltQuickStart(collectedRef: string, collectedMinimum: string, fixtureRef: string, fixtureMinimum: string, source: string) {
  const caption = screen.getByText(`nen bootstrap · ${fixtureRef}`);
  const captionToken = caption.textContent?.trim().match(/^nen bootstrap · (\S+)$/)?.[1] ?? null;
  expect(captionToken).toBe(fixtureRef);
  expect(captionToken).not.toBe(collectedRef);
  const contract = screen.getByText(`hatsu nen/contract.json · dependency.minimum ${fixtureMinimum} · pinned_ref ${fixtureRef} · ${source}`);
  const pins = contract.textContent?.match(/dependency\.minimum (\S+) · pinned_ref (\S+)/);
  expect(pins?.[1]).toBe(fixtureMinimum);
  expect(pins?.[2]).toBe(fixtureRef);
  expect(pins?.[1]).not.toBe(collectedMinimum);
  expect(pins?.[2]).not.toBe(collectedRef);
  const figure = caption.closest('figure');
  expect(figure).not.toBeNull();
  expectSingleFlagArgument(bootstrapCommand(figure), '--ref', fixtureRef);
}

describe('QuickStartFragment', () => {
  it('renders one tab per surface and the Claude Code install first', () => {
    render(<QuickStartFragment />);
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByRole('tab', { name: 'Grok Build' })).toBeVisible();
    expect(screen.getByRole('tabpanel')).toHaveTextContent('hatsu_surface_link.sh');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('/kurapika <request>');
  });
  it('switches to the Codex surface with its own spelling', () => {
    render(<QuickStartFragment />);
    fireEvent.click(screen.getByRole('tab', { name: 'Codex' }));
    expect(screen.getByRole('tabpanel')).toHaveTextContent('$hatsu:ten');
  });
  it('shows the Nen bootstrap at the pinned ref from hatsu nen/contract.json', () => {
    const { nenDependency } = buildStaticData();
    render(<QuickStartFragment />);
    const caption = screen.getByText(`nen bootstrap · ${nenDependency.pinnedRef}`);
    expect(caption.textContent?.trim().match(/^nen bootstrap · (\S+)$/)?.[1]).toBe(nenDependency.pinnedRef);
    const contract = screen.getByText(`hatsu nen/contract.json · dependency.minimum ${nenDependency.minimum} · pinned_ref ${nenDependency.pinnedRef} · ${nenDependency.source}`);
    const pins = contract.textContent?.match(/dependency\.minimum (\S+) · pinned_ref (\S+)/);
    expect(pins?.[1]).toBe(nenDependency.minimum);
    expect(pins?.[2]).toBe(nenDependency.pinnedRef);
    const figure = caption.closest('figure');
    expectSingleFlagArgument(bootstrapCommand(figure), '--ref', nenDependency.pinnedRef);
  });
  it('follows a rebuilt Hatsu Nen contract on the caption, the contract line and the bootstrap --ref independently', async () => {
    const collected = buildStaticData();
    const collectedRef = collected.nenDependency.pinnedRef;
    const collectedMinimum = collected.nenDependency.minimum;
    const { fixtureRef, fixtureMinimum } = fixtureFor(collectedRef, collectedMinimum);
    const data = rebuildBootstrapSnippet(collected, fixtureRef, fixtureMinimum);
    await mockStaticQuery(data);
    try {
      render(<QuickStartFragment />);
      expectRebuiltQuickStart(collectedRef, collectedMinimum, fixtureRef, fixtureMinimum, data.nenDependency.source);
    } finally {
      await mockStaticQuery();
    }
  });
  it('uses the -alt fixture when the collected pin is already the default fixture ref', async () => {
    const collectedRef = 'v0.0.0-fixture';
    const collectedMinimum = '0.0-fixture';
    const { fixtureRef, fixtureMinimum } = fixtureFor(collectedRef, collectedMinimum);
    expect(fixtureRef).toBe('v0.0.0-fixture-alt');
    expect(fixtureMinimum).toBe('0.0-fixture-alt');
    const data = rebuildBootstrapSnippet(buildStaticData(), fixtureRef, fixtureMinimum);
    await mockStaticQuery(data);
    try {
      render(<QuickStartFragment />);
      expectRebuiltQuickStart(collectedRef, collectedMinimum, fixtureRef, fixtureMinimum, data.nenDependency.source);
    } finally {
      await mockStaticQuery();
    }
  });
  it('catches an earlier wrong --ref when a later commented --ref would satisfy a last-match helper', () => {
    const expected = 'v0.0.0-fixture-alt';
    const command = [
      'bash nen-bootstrap.sh --ref v0.0.0-wrong',
      '# example: --ref v0.0.0-fixture-alt',
    ].join('\n');
    expect(commandFlagArguments(command, '--ref')).toEqual(['v0.0.0-wrong']);
    expect(commandFlagArguments(command, '--ref')).not.toEqual([expected]);
    expect(() => expectSingleFlagArgument(command, '--ref', expected)).toThrow();
    const trailing = 'bash nen-bootstrap.sh --ref v0.0.0-fixture # example: --ref v0.0.0-fixture-alt';
    expect(commandFlagArguments(trailing, '--ref')).toEqual(['v0.0.0-fixture']);
    expect(commandFlagArguments('echo foo--ref v0.0.0-fixture-alt', '--ref')).toEqual([]);
  });
});

describe('OssVsCloudFragment, SupportFragment, FaqFragment', () => {
  it('compares open source and the Cloud tier with Included / Coming later / Not included cells', () => {
    render(<OssVsCloudFragment />);
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getAllByText(/Included$/).length).toBeGreaterThan(5);
    expect(screen.getAllByText(/Coming later$/).length).toBeGreaterThan(3);
    expect(screen.getAllByText(/Not included$/).length).toBe(3);
    expect(screen.getByText(/never for customers' work/)).toBeInTheDocument();
  });
  it('renders the sponsor button and the empty wall', () => {
    render(<SupportFragment />);
    expect(screen.getByTestId('sponsor-button')).toHaveAttribute('href', 'https://github.com/sponsors/zheref');
    expect(screen.getByTestId('sponsor-wall')).toHaveTextContent('No sponsors yet');
  });
  it('renders the nine FAQ entries including the current port-rulings migration and 1.x upgrade sequence', () => {
    render(<FaqFragment />);
    expect(document.querySelectorAll('details > summary')).toHaveLength(9);
    expect(screen.getByText(/own key or subscription on the surface you run/)).toBeInTheDocument();
    expect(screen.getByText(/Prepare the gates file first/)).toHaveTextContent('Hatsu 1.x requires Nen 1.x');
    expect(screen.getByText('What happened to the port-rulings skill?')).toBeInTheDocument();
    expect(screen.getByText(/The old hatsu:bankai-rule command no longer resolves/)).toHaveTextContent('hatsu:kido <from> to <to> [ruling <text>]');
    expect(screen.getByText(/Killua in mvp-local may merge locally onto trunk/)).toBeInTheDocument();
  });
});

describe('Layout and pages', () => {
  it('wraps content with a skip link, header, main and footer carrying the source versions', () => {
    render(<Layout><p>body</p></Layout>);
    expect(screen.getByText('Skip to content')).toHaveAttribute('href', '#main');
    expect(screen.getByRole('main')).toHaveTextContent('body');
    expect(document.querySelectorAll('#main')).toHaveLength(1);
    expect(screen.getByText(/hatsu 1\.\d+\.\d+ · nen \d+\.\d+\.\d+/)).toBeInTheDocument();
  });
  it('renders the landing page with every section id the nav and the screenshots use', () => {
    const { container } = render(<IndexPage {...pageProps} />);
    for (const id of ['hero', 'versions', 'personas', 'problem', 'how', 'stages', 'architecture', 'quickstart', 'open-source', 'support', 'services', 'faq']) expect(container.querySelector(`#${id}`), id).not.toBeNull();
    expect(container.querySelector('#hero + #versions')).not.toBeNull();
    expect(container.querySelector('#versions + #personas')).not.toBeNull();
  });
  it('renders the services page with an h1 and no character name, and the 404 page', () => {
    const { container, unmount } = render(<ServicesPage {...pageProps} />);
    expect(within(container).getByRole('heading', { level: 1 })).toHaveTextContent('Governed AI delivery setup');
    const text = container.textContent?.toLowerCase() ?? '';
    for (const n of names.characterNames) expect(text).not.toMatch(new RegExp(`\\b${n}\\b`));
    unmount();
    render(<NotFound {...pageProps} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('No gate here.');
  });
  it('renders the pricing page with every tier TBD-tagged and the Cloud tier label only', () => {
    const { container } = render(<PricingPage {...pageProps} />);
    expect(container.querySelectorAll('[data-tier]')).toHaveLength(3);
    expect(container.querySelectorAll('[data-tbd="true"]').length).toBeGreaterThanOrEqual(5);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Cloud tier');
  });
});
