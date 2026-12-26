import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, BarChart3, AlertTriangle, Shield } from 'lucide-react';
import SEO from '../components/SEO';

const sections = [
  {
    icon: BarChart3,
    title: 'Backtest Methodology',
    items: [
      'Backtest period: 2020-01-01 to 2025-12-31',
      'Universe: Nifty 500 + Alpha 40 liquid NSE stocks',
      'Total signals evaluated: 1,247',
      'Slippage assumption: 0.10% per trade (entry + exit)',
      'Transaction cost: 0.05% per trade (brokerage + STT + DP charges)',
      'Benchmark: Nifty 50 Total Returns Index',
      'Results exclude capital-gains tax; individual outcomes will vary',
    ],
  },
  {
    icon: Shield,
    title: 'Risk & Limitations',
    items: [
      'Past performance does not guarantee future results',
      'All strategies are deterministic mathematical models for educational research only',
      'Market regimes shift — historical edge can underperform in changing macro conditions',
      'Drawdowns of 15–25% are normal even for high-scoring setups',
      'Position sizing is the primary risk control — ABCD tranche spacing helps structure entries but does not eliminate downside risk',
      'No quantitative model accounts for sudden corporate actions, fraud, or regulatory shocks',
    ],
  },
  {
    icon: AlertTriangle,
    title: 'Strategy Application Rules',
    items: [
      'Each strategy evaluates explicit entry and exit conditions; triggers fire only when all rules align',
      'Smart Money & Balance-Sheet Gates (D/E, pledge, profit floor) act as hard-reject filters before scoring',
      'Minimum audit score of 60/100 required for any setup to qualify',
      'Confluence across multiple strategies does not guarantee positive returns',
    ],
  },
  {
    icon: BookOpen,
    title: 'Data Sources',
    items: [
      'Price data: NSE/BSE daily closes adjusted for splits and bonuses',
      'Fundamental data: Quarterly corporate filings and annual reports',
      'Institutional flow: FII/DII holdings from SEBI-mandated quarterly disclosures',
      'Promoter data: Exchange filings including pledged-share disclosures',
      'Smart Money composite: Promoter + FII + DII ownership alignment',
    ],
  },
];

const Methodology: React.FC = () => {
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <div className="bg-[var(--background)] text-[var(--foreground)] py-12 sm:py-16 px-4 sm:px-6">
      <SEO
        title="Methodology"
        description="Learn how MarketBeacon Pro backtests, validates, and applies its 9 rules-based strategies, hard-reject gates, and data sources."
        url="/methodology"
      />

      <div className="max-w-3xl mx-auto">
        <Link
          to="/"
          className="inline-flex min-h-11 items-center gap-2 text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider hover:text-[var(--foreground)] transition-colors mb-8"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
        </Link>

        <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--foreground)] mb-4">
          Methodology
        </h1>
        <p className="text-[var(--muted-foreground)] text-sm sm:text-base mb-10 max-w-2xl leading-relaxed">
          How MarketBeacon Pro builds, audits, and backtests its 9 rules-based strategies. All models are for educational research — not investment advice.
        </p>

        <div className="space-y-8">
          {sections.map((section, i) => (
            <section
              key={i}
              className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-6 sm:p-8"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="w-9 h-9 rounded-xl bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center shrink-0">
                  <section.icon className="w-4 h-4 text-[var(--primary)]" />
                </div>
                <h2 className="text-lg font-black text-[var(--foreground)] tracking-tight">
                  {section.title}
                </h2>
              </div>
              <ul className="space-y-2.5">
                {section.items.map((item, j) => (
                  <li
                    key={j}
                    className="flex items-start gap-2.5 text-sm text-[var(--muted-foreground)] leading-relaxed"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[var(--primary)] mt-2 shrink-0"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <aside className="mt-10 p-6 rounded-2xl bg-[var(--secondary)] border border-[var(--border)]">
          <p className="text-xs text-[var(--warning)] uppercase tracking-wider mb-2 font-black">
            Educational Disclaimer
          </p>
          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            MarketBeacon Pro is an educational platform for rules-based equity research. Nothing on this website constitutes investment advice, a recommendation, or an offer to buy or sell securities. Always consult a SEBI-registered investment adviser before making financial decisions.
          </p>
        </aside>

        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/analysis/"
            className="inline-flex min-h-11 items-center gap-2 px-6 py-3 border border-[var(--border)] bg-[var(--card)] hover:bg-[var(--secondary)] text-[var(--foreground)] rounded-xl font-bold text-sm transition-colors"
          >
            Browse Audited Stocks
          </Link>
          <Link
            to="/login"
            className="inline-flex min-h-11 items-center gap-2 px-6 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-xl font-bold text-sm transition-colors"
          >
            Open Research Workspace <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Methodology;
