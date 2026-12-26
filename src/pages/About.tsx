import React from 'react';
import { Link } from 'react-router-dom';
import { Target, ShieldCheck, TrendingUp, Users, BarChart3, BookOpen, ArrowRight } from 'lucide-react';
import SEO from '../components/SEO';
import { COMPANY_LEGAL_NAME } from '../lib/constants';

export const AUTHORS = [
  {
    slug: 'diwakar-singh',
    name: 'Diwakar Singh',
    role: 'Founder & Lead Systems Architect',
    initials: 'DS',
    credentials:
      'Quantitative systems engineer building rules-based NSE screening pipelines, 100-point fundamental audit engines, and ABCD drawdown frameworks.',
  },
  {
    slug: 'marketbeacon-research',
    name: 'MarketBeacon Research Desk',
    role: 'Editorial & Strategy Review',
    initials: 'MR',
    credentials:
      'Reviews all educational market studies against exchange filings, Screener fundamental snapshots, and SEBI educational boundary guidelines.',
  },
];

const AboutPage: React.FC = () => {
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const values = [
    {
      icon: ShieldCheck,
      title: 'Transparency',
      desc: 'Every score, pass/fail gate, and rule condition is shown openly alongside its source metric.',
    },
    {
      icon: BarChart3,
      title: 'Data-Driven',
      desc: 'All models run on publicly available NSE/BSE price and corporate filing datasets.',
    },
    {
      icon: TrendingUp,
      title: 'Regime Discipline',
      desc: 'Strategies adapt explicitly to trend, drawdown, and balance-sheet quality rules.',
    },
    {
      icon: Users,
      title: 'Investor-First',
      desc: 'Designed for self-directed Indian equity researchers seeking structured workflows.',
    },
    {
      icon: BookOpen,
      title: 'Education First',
      desc: 'Built to explain why a stock passes or fails — never tips, hype, or price targets.',
    },
    {
      icon: Target,
      title: 'Structured Execution',
      desc: 'ABCD Tranche levels frame staggered position sizing and invalidation discipline.',
    },
  ];

  return (
    <div className="bg-[var(--background)] text-[var(--foreground)] py-12 sm:py-16 px-4 sm:px-6">
      <SEO
        title="About MarketBeacon Pro"
        description="Learn about MarketBeacon Pro — rules-based Indian stock research tools, methodology, and editorial contributors."
        url="/about"
      />

      <div className="max-w-3xl mx-auto space-y-12">
        <header className="text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[var(--border)] bg-[var(--secondary)]">
            <Target className="h-4 w-4 text-[var(--primary)]" />
            <span className="text-xs font-bold text-[var(--primary)] uppercase tracking-widest">
              Our Story
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--foreground)]">
            About MarketBeacon Pro
          </h1>
          <p className="text-[var(--muted-foreground)] text-sm sm:text-base leading-relaxed max-w-2xl mx-auto">
            {COMPANY_LEGAL_NAME} built MarketBeacon Pro so individual Indian equity researchers can inspect fundamental audits, institutional shareholding trends, and ABCD tranche levels in one transparent workspace.
          </p>
        </header>

        {/* Mission */}
        <section className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 space-y-3">
          <h2 className="text-lg font-black text-[var(--foreground)] tracking-tight">Our Mission</h2>
          <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed">
            Make rules-based equity research clear, verifiable, and affordable for Indian retail investors — without black-box scores, opaque stock tips, or bloated enterprise terminal fees.
          </p>
        </section>

        {/* Problem */}
        <section className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 space-y-4">
          <h2 className="text-lg font-black text-[var(--foreground)] tracking-tight">What the Platform Provides</h2>
          <div className="space-y-3 text-sm text-[var(--muted-foreground)] leading-relaxed">
            <p>
              Most retail market commentary relies on headlines or isolated indicators. MarketBeacon Pro pairs balance-sheet hard-reject gates with deterministic technical triggers:
            </p>
            <ul className="space-y-2.5 pl-1">
              <li className="flex items-start gap-2.5">
                <span className="text-[var(--primary)] font-bold" aria-hidden="true">→</span>
                <span>
                  <strong className="text-[var(--foreground)] font-bold">ABCD Reference Levels</strong> — Structured multi-tranche drawdown zones and invalidation framing
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-[var(--primary)] font-bold" aria-hidden="true">→</span>
                <span>
                  <strong className="text-[var(--foreground)] font-bold">100-Point Audit Score</strong> — Balance-sheet debt, promoter pledge, ROE/ROCE, and profit quality checks
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-[var(--primary)] font-bold" aria-hidden="true">→</span>
                <span>
                  <strong className="text-[var(--foreground)] font-bold">FII / DII / Promoter Tracking</strong> — Quarterly institutional ownership alignment across NSE companies
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="text-[var(--primary)] font-bold" aria-hidden="true">→</span>
                <span>
                  <strong className="text-[var(--foreground)] font-bold">Public Model Portfolio Log</strong> — Openly published simulation runs, drawdowns, and trade records
                </span>
              </li>
            </ul>
          </div>
        </section>

        {/* Core Principles */}
        <section className="space-y-6">
          <h2 className="text-lg font-black text-[var(--foreground)] tracking-tight text-center">
            Core Principles
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {values.map((v, i) => (
              <div
                key={i}
                className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 flex gap-4 items-start"
              >
                <div className="p-2.5 bg-[var(--secondary)] border border-[var(--border)] rounded-xl shrink-0">
                  <v.icon className="h-4 w-4 text-[var(--primary)]" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-[var(--foreground)] mb-1">{v.title}</h3>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">{v.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Authors & Editorial Team (E-E-A-T Anchors) */}
        <section
          aria-labelledby="authors-heading"
          className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div>
            <h2 id="authors-heading" className="text-lg font-black text-[var(--foreground)] tracking-tight">
              Authors &amp; Research Contributors
            </h2>
            <p className="text-xs sm:text-sm text-[var(--muted-foreground)] mt-1">
              Every methodology guide and educational article is authored and reviewed by named contributors.
            </p>
          </div>
          <div className="space-y-5">
            {AUTHORS.map(member => (
              <article
                key={member.slug}
                id={`author-${member.slug}`}
                className="flex flex-col sm:flex-row items-start gap-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-4 scroll-mt-24"
              >
                <div className="w-12 h-12 rounded-full bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center text-sm font-black shrink-0">
                  {member.initials}
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-[var(--foreground)]">{member.name}</h3>
                  <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider">
                    {member.role}
                  </p>
                  <p className="text-xs sm:text-sm text-[var(--muted-foreground)] leading-relaxed">
                    {member.credentials}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Verifiable Coverage Facts */}
        <section aria-label="Platform scope" className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { value: '476+', label: 'Audited NSE Stocks' },
            { value: '9', label: 'Rules-Based Strategies' },
            { value: '100-Pt', label: 'Fundamental Audit Gate' },
          ].map((stat, i) => (
            <div
              key={i}
              className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 text-center"
            >
              <p className="text-2xl font-black text-[var(--primary)]">{stat.value}</p>
              <p className="text-xs text-[var(--muted-foreground)] uppercase tracking-wider mt-1 font-bold">
                {stat.label}
              </p>
            </div>
          ))}
        </section>

        {/* CTA */}
        <section className="bg-[var(--secondary)] border border-[var(--border)] rounded-2xl p-8 text-center space-y-4">
          <h2 className="text-xl font-black text-[var(--foreground)]">Explore the Research Directory</h2>
          <p className="text-sm text-[var(--muted-foreground)] max-w-lg mx-auto">
            Browse public 100-point fundamental reports across NSE sectors or compare Free, Pro, and Alpha plans.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-1">
            <Link
              to="/analysis/"
              className="inline-flex min-h-11 items-center gap-2 px-6 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-xl font-bold text-sm transition-colors"
            >
              Browse Stock Directory <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/license-desk"
              className="inline-flex min-h-11 items-center gap-2 px-6 py-3 border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--background)] text-[var(--foreground)] rounded-xl font-bold text-sm transition-colors"
            >
              Compare Plans (₹0 – ₹199)
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
};

export default AboutPage;
