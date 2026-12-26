import React from 'react';
import { Link } from 'react-router-dom';
import {
  Zap,
  BookOpen,
  ShieldCheck,
  Award,
  Compass,
  Search,
  BarChart3,
  Layers,
  Target,
  TrendingUp,
  Brain,
  GraduationCap,
  Code2,
  ExternalLink,
  ArrowRight,
  ChevronRight,
} from 'lucide-react';
import SEO from '../../components/SEO';

export const IntroPage: React.FC = () => {
  return (
    <div className="max-w-none space-y-12 text-[var(--foreground)]">
      <SEO
        title="Documentation — MarketBeacon Pro"
        description="Complete guides for the ABCD Framework, 9 rules-based NSE strategies, fundamental audit gates, and API reference."
        url="/docs/intro"
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-2xl bg-[var(--secondary)] border border-[var(--border)] p-8 md:p-12 lg:p-14">
        <div className="relative max-w-3xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--card)] border border-[var(--border)] text-[var(--primary)] text-xs font-bold mb-6">
            <span className="inline-block h-2 w-2 rounded-full bg-[var(--primary)]" aria-hidden="true" />
            <span>v18.5.0-PRO · Educational Documentation</span>
          </div>
          <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-tight mb-5 text-[var(--foreground)]">
            MarketBeacon Pro{' '}
            <span className="text-[var(--primary)]">Documentation</span>
          </h1>
          <p className="text-base md:text-lg text-[var(--muted-foreground)] leading-relaxed mb-8 max-w-2xl">
            Rules-based Indian equity research with mathematical transparency. Guides for the ABCD reference ladder, 9 strategies, and 100-point fundamental audit gates.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/docs/quickstart"
              className="group inline-flex min-h-11 items-center gap-2 px-6 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold rounded-xl text-sm transition-colors"
            >
              <span>Get Started</span>
              <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
            </Link>
            <Link
              to="/docs/abc-framework"
              className="inline-flex min-h-11 items-center gap-2 px-6 py-3 bg-[var(--card)] hover:bg-[var(--background)] border border-[var(--border)] text-[var(--foreground)] font-semibold rounded-xl text-sm transition-colors"
            >
              <BookOpen className="h-4 w-4 text-[var(--primary)]" />
              <span>ABCD Framework</span>
            </Link>
            <Link
              to="/analysis/"
              className="inline-flex min-h-11 items-center gap-2 px-4 py-3 bg-transparent hover:bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] font-semibold rounded-xl text-sm transition-colors"
            >
              <ExternalLink className="h-4 w-4" />
              <span>Browse Stock Directory</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Navigation Cards */}
      <section>
        <div className="mb-6">
          <h2 className="text-2xl md:text-3xl font-black tracking-tight text-[var(--foreground)]">
            Start Here
          </h2>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">
            Choose your entry point based on your research workflow
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              icon: GraduationCap,
              title: 'New to MarketBeacon?',
              description:
                'Start with the fundamentals. Learn the ABCD framework, hard-reject rules, and how to read a stock audit.',
              cta: 'Beginner Path',
              href: '/docs/beginner-path',
              items: ['ABCD Framework', 'Core Selection Rules', 'Risk Management', 'Platform Tour'],
            },
            {
              icon: Zap,
              title: 'Know the Basics?',
              description:
                'Jump straight to strategies. Compare all 9 rules-based setups across Free, Pro, and Alpha tiers.',
              cta: 'Strategy Library',
              href: '/docs/strategies',
              items: ['Free Strategies', 'Pro Strategies', 'Alpha Strategies', 'Comparison Table'],
            },
            {
              icon: Code2,
              title: 'Building Integrations?',
              description:
                'API reference, data schemas, and calculation methodology for quantitative researchers.',
              cta: 'API Reference',
              href: '/docs/api-reference',
              items: ['REST Endpoints', 'Data Schemas', 'Rate Limits', 'Calculation Specs'],
            },
          ].map((card, i) => (
            <Link
              key={i}
              to={card.href}
              className="group bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 hover:border-[var(--primary)] transition-colors flex flex-col"
            >
              <div className="w-12 h-12 rounded-xl bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center mb-4">
                <card.icon className="h-6 w-6 text-[var(--primary)]" />
              </div>
              <h3 className="text-lg font-black text-[var(--foreground)] mb-2">{card.title}</h3>
              <p className="text-sm text-[var(--muted-foreground)] leading-relaxed mb-5 flex-1">
                {card.description}
              </p>
              <ul className="space-y-1.5 mb-5">
                {card.items.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-center gap-2 text-xs font-medium text-[var(--muted-foreground)]"
                  >
                    <ChevronRight className="h-3.5 w-3.5 text-[var(--primary)] shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <div className="inline-flex items-center gap-2 text-sm font-bold text-[var(--primary)] group-hover:gap-3 transition-all">
                <span>{card.cta}</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Full Documentation Index */}
      <section>
        <h2 className="text-2xl md:text-3xl font-black tracking-tight mb-6 text-[var(--foreground)]">
          Complete Documentation
        </h2>

        <div className="space-y-8">
          {DOC_SECTIONS.map(section => (
            <div
              key={section.id}
              className="bg-[var(--card)] border border-[var(--border)] rounded-2xl overflow-hidden"
            >
              <div className="p-6 md:p-8 border-b border-[var(--border)] bg-[var(--secondary)]">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--card)] border border-[var(--border)] text-[var(--primary)] text-xs font-bold mb-3">
                  {section.badge}
                </div>
                <h3 className="text-xl md:text-2xl font-black text-[var(--foreground)]">
                  {section.title}
                </h3>
                <p className="text-sm text-[var(--muted-foreground)] mt-1 max-w-2xl">
                  {section.description}
                </p>
              </div>
              <div className="p-6 md:p-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {section.pages.map(page => (
                    <Link
                      key={page.slug}
                      to={page.slug}
                      className="group flex items-start gap-4 p-4 rounded-xl bg-[var(--background)] border border-[var(--border)] hover:border-[var(--primary)] transition-colors"
                    >
                      <div className="w-10 h-10 rounded-lg bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center shrink-0 text-[var(--primary)]">
                        <page.icon className="h-5 w-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="font-bold text-sm text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
                          {page.title}
                        </h4>
                        <p className="text-xs text-[var(--muted-foreground)] mt-1 line-clamp-2 leading-relaxed">
                          {page.description}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-2.5">
                          {page.difficulty && (
                            <span className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider rounded-full bg-[var(--secondary)] border border-[var(--border)] text-[var(--foreground)]">
                              {page.difficulty}
                            </span>
                          )}
                          {page.updated && (
                            <span className="text-xs text-[var(--muted-foreground)]">
                              Updated {page.updated}
                            </span>
                          )}
                        </div>
                      </div>
                      <ChevronRight className="h-4 w-4 text-[var(--muted-foreground)] group-hover:text-[var(--primary)] transition-colors shrink-0 mt-1" />
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer CTA */}
      <section className="bg-[var(--secondary)] border border-[var(--border)] rounded-2xl p-8 md:p-10 text-center">
        <h2 className="text-2xl md:text-3xl font-black mb-3 text-[var(--foreground)]">
          Ready to explore audited NSE stocks?
        </h2>
        <p className="text-sm md:text-base text-[var(--muted-foreground)] max-w-xl mx-auto mb-6">
          Inspect 476+ NSE companies with transparent fundamental checks, peer comparisons, and ABCD reference framing.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            to="/analysis/"
            className="inline-flex min-h-11 items-center px-6 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold text-sm rounded-xl transition-colors"
          >
            Browse Stock Directory
          </Link>
          <Link
            to="/license-desk"
            className="inline-flex min-h-11 items-center px-6 py-3 bg-[var(--card)] border border-[var(--border)] text-[var(--foreground)] font-bold text-sm rounded-xl hover:bg-[var(--background)] transition-colors"
          >
            Compare Free, Pro &amp; Alpha
          </Link>
        </div>
      </section>
    </div>
  );
};

const DOC_SECTIONS = [
  {
    id: 'foundation',
    badge: 'Foundation',
    title: 'ABCD Framework & Core Rules',
    description: 'The mathematical backbone of every strategy. Master these before anything else.',
    pages: [
      {
        slug: '/docs/abc-framework',
        icon: Layers,
        title: 'ABCD Averaging Framework',
        description: 'Tranche-based position building with 10% gap rule, laddered targets, and platform integration.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/core-selection-rules',
        icon: ShieldCheck,
        title: 'Core Selection Rules',
        description: 'Universal filters: market cap tiers, fundamental audit, smart money threshold, D/E limits.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/risk-management',
        icon: Target,
        title: 'Risk Management & Allocation',
        description: '50:30:20 rule, portfolio sizing, sector caps, tranche sizing, invalidation points.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/baskets',
        icon: Search,
        title: 'Understanding Baskets',
        description: 'Elite (Super 45), Quality (Good 45), Growth, and Fallen Value universes.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
    ],
  },
  {
    id: 'free-strategies',
    badge: 'Free Tier (₹0)',
    title: 'Free Strategies',
    description: 'Available to all users. Statistical mean reversion and demand zones.',
    pages: [
      {
        slug: '/docs/bollinger',
        icon: BarChart3,
        title: 'Bollinger Band Strategy',
        description: 'Lower band touch + squeeze confirmation + fundamental gate.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/envelope-long',
        icon: Layers,
        title: 'Envelope Long',
        description: 'Weekly lower envelope demand zone for Elite/Quality baskets.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/envelope-short',
        icon: TrendingUp,
        title: 'Envelope Short (Pullback)',
        description: 'EMA 200 pullback in confirmed uptrend with tighter 5% averaging.',
        difficulty: 'intermediate',
        updated: '2026-07-01',
      },
    ],
  },
  {
    id: 'pro-strategies',
    badge: 'Pro Tier (₹99/mo)',
    title: 'Pro Strategies',
    description: 'Structural patterns with ABCD integration. Included in Pro and Alpha plans.',
    pages: [
      {
        slug: '/docs/sma-bcd',
        icon: BarChart3,
        title: 'SMA + BCD (Stacking Reversal)',
        description: 'Bearish SMA stack (20<50<200) structural reversal reference.',
        difficulty: 'intermediate',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/52w-high-low',
        icon: Compass,
        title: '52-Week High/Low',
        description: 'Annual range statistical scanner within 3% of 52W low.',
        difficulty: 'intermediate',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/cup-handle',
        icon: Target,
        title: 'Cup with Handle + ABCD',
        description: 'U-shaped base 3–12 months with tight handle <= 15%.',
        difficulty: 'advanced',
        updated: '2026-07-01',
      },
    ],
  },
  {
    id: 'alpha-strategies',
    badge: 'Alpha Tier (₹199/mo)',
    title: 'Alpha Strategies',
    description: 'Deep value, velocity retest, and price action at validated zones.',
    pages: [
      {
        slug: '/docs/support-resistance',
        icon: BarChart3,
        title: 'Support & Resistance (S&R)',
        description: 'Historically validated zones and multi-retest structure.',
        difficulty: 'advanced',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/institutional-reset',
        icon: Award,
        title: 'Institutional Reset (67%)',
        description: '67%+ drawdown from ATH with intact sales and profit.',
        difficulty: 'advanced',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/velocity-retest',
        icon: Zap,
        title: 'Velocity Retest (20%)',
        description: '20%+ rally from deep base (<200 DMA) followed by origin retest.',
        difficulty: 'advanced',
        updated: '2026-07-01',
      },
    ],
  },
  {
    id: 'platform',
    badge: 'Platform Mastery',
    title: 'Platform Mastery',
    description: 'Guides for every tool across the research workspace.',
    pages: [
      {
        slug: '/docs/screener',
        icon: Search,
        title: 'Matrix Screener',
        description: 'Universe selection, strategy dropdown, Passed/Observation/Fail tabs, CSV export.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/alpha-hub',
        icon: Compass,
        title: 'Alpha Hub',
        description: 'Capital allocation engine, basket distribution, and strategy breakdown.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/charts',
        icon: BarChart3,
        title: 'Chart Terminal',
        description: 'Multi-timeframe OHLCV, ABCD overlays, S&R zones, and accessible table view.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/beacon-ai',
        icon: Brain,
        title: 'BeaconAI Assistant',
        description: 'Portfolio analysis, strategy checks, and risk summary queries.',
        difficulty: 'intermediate',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/manager',
        icon: Layers,
        title: 'Portfolio Manager',
        description: 'Position tracking, allocation vs target, and tranche status.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/journal',
        icon: BookOpen,
        title: 'Trade Journal',
        description: 'Decision ledger with reasoning tags and outcome analytics.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/education',
        icon: GraduationCap,
        title: 'Learning Centre',
        description: 'Structured curriculum from Foundation through Live Application.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
    ],
  },
  {
    id: 'reference',
    badge: 'Reference',
    title: 'Reference & Resources',
    description: 'Glossary, methodology, data sources, FAQ, and developer specs.',
    pages: [
      {
        slug: '/docs/glossary',
        icon: BookOpen,
        title: 'Glossary',
        description: 'Definitions for ABCD, tranche, smart money, basket, and invalidation.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/calculation-methodology',
        icon: Code2,
        title: 'Calculation Methodology',
        description: 'Formulas for audit scores, ABCD levels, envelope bands, and drawdowns.',
        difficulty: 'advanced',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/data-sources',
        icon: Search,
        title: 'Data Sources & Quality',
        description: 'NSE/BSE feeds, corporate filings sourcing, and update cadence.',
        difficulty: 'intermediate',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/api-reference',
        icon: Code2,
        title: 'API Reference',
        description: 'REST endpoints, authentication, and data schemas.',
        difficulty: 'advanced',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/faq',
        icon: Search,
        title: 'Frequently Asked Questions',
        description: 'Billing, 48-hour refunds, strategy access, and data cadence.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
      {
        slug: '/docs/changelog',
        icon: ExternalLink,
        title: 'Changelog',
        description: 'Version history, feature releases, and platform updates.',
        difficulty: 'beginner',
        updated: '2026-07-01',
      },
    ],
  },
];

export default IntroPage;
