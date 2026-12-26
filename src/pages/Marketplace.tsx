import SEO from '../components/SEO';
import React, { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Zap,
  ShieldCheck,
  ChevronRight,
  Check,
  Gift,
  Flame,
  Target,
  BarChart2,
  Crown,
  X,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import UpgradeModal from '../components/modals/UpgradeModal';
import { Confetti } from '../components/ui/Confetti';
import { safeJsonParse, getApiUrl } from '../lib/api-utils';
import {
  PAYMENT_PROCESSOR,
  REFUND_WINDOW_HOURS,
  SUPPORT_EMAIL,
  TRIAL_CODE,
  waLink,
} from '../lib/constants';
import { formatINR } from '../lib/formatters';
import { BASKETS } from '../data/stocks';

const API_URL = getApiUrl();

const Badge = ({ children, color = 'emerald' }: { children: React.ReactNode; color?: string }) => {
  const colors: Record<string, string> = {
    blue: 'bg-[var(--secondary)] text-[var(--info)] border-[var(--border)]',
    amber: 'bg-[var(--secondary)] text-[var(--warning)] border-[var(--border)]',
    emerald: 'bg-[var(--secondary)] text-[var(--primary)] border-[var(--border)]',
    rose: 'bg-[var(--secondary)] text-[var(--error)] border-[var(--border)]',
  };
  return (
    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border uppercase tracking-wider ${colors[color] || colors.emerald}`}>
      {children}
    </span>
  );
};

const TrustStat = ({ value, label, icon: Icon }: { value: string; label: string; icon: React.ComponentType<any> }) => (
  <motion.div
    whileHover={{ y: -2, scale: 1.02 }}
    className="flex items-center gap-3 border border-[var(--border)] bg-[var(--card)] rounded-2xl px-4 py-3 shadow-sm"
  >
    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border border-[var(--border)] bg-[var(--secondary)]">
      <Icon className="h-4 w-4 text-[var(--primary)]" />
    </div>
    <div className="text-left">
      <div className="text-lg font-black text-[var(--foreground)] tracking-tight leading-none">{value}</div>
      <div className="text-xs font-bold text-[var(--muted-foreground)] mt-0.5 leading-tight">{label}</div>
    </div>
  </motion.div>
);

const FeatureRow = ({ feature, included }: { feature: string; included: boolean }) => (
  <div className={`flex items-center space-x-3 py-2.5 border-b border-[var(--border)] ${included ? '' : 'opacity-50'}`}>
    <div
      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
        included ? 'bg-[var(--secondary)] text-[var(--primary)]' : 'bg-[var(--secondary)] text-[var(--muted-foreground)]'
      }`}
    >
      {included ? <Check className="h-3.5 w-3.5" /> : <X className="h-3.5 w-3.5" />}
    </div>
    <span className="text-xs font-bold text-[var(--foreground)] leading-snug">{feature}</span>
  </div>
);

const MembershipPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [selectedTier, setSelectedTier] = useState<'pro' | 'alpha'>('alpha');
  const [billing, setBilling] = useState<'monthly' | 'yearly'>('yearly');
  const [voucherCode, setVoucherCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [voucherStatus, setVoucherStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [voucherMsg, setVoucherMsg] = useState('');
  const [showConfetti, setShowConfetti] = useState(false);

  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const [previewPlan, setPreviewPlan] = useState<'pro' | 'alpha'>('alpha');

  const universeCount = useMemo(() => new Set(Object.values(BASKETS).flat()).size, []);
  const userTier = user?.tier || 'free';
  const isActive = (tier: string) => {
    if (userTier === 'alpha') return true;
    if (userTier === 'pro' && tier !== 'alpha') return true;
    return userTier === tier;
  };

  const prices = {
    pro: { monthly: 99, yearly: 799 },
    alpha: { monthly: 199, yearly: 1599 },
  };

  const allFeatures = [
    ['Live Screener (Passed Audit / Observation / Rejected)', true, true, true],
    ['Wealth Desk — Portfolio Tracker', true, true, true],
    ['Trade Journal & Ledger', true, true, true],
    ['Bollinger Band Strategy', true, true, true],
    ['Envelope Long / Short Strategy', true, true, true],
    ['ABCD Ladder Pattern', false, true, true],
    ['Structural Pivot Breakouts', false, true, true],
    ['52-Week High-Low Scanner', false, true, true],
    ['SMA + BCD Strategy', false, true, true],
    ['Cup with Handle + ABCD', false, true, true],
    ['Velocity Retest — Deep Demand (20%)', false, false, true],
    ['67% Deep Recovery Audit', false, false, true],
    ['Support & Resistance Core Logic', false, false, true],
    ['Priority Alpha Strategy Triggers', false, false, true],
    ['Institutional Reset Strategy', false, false, true],
    ['Alpha Hub — All Baskets Unlocked', false, false, true],
  ];

  const handleRedeemVoucher = async () => {
    if (!user) {
      navigate(`/login?trial=${encodeURIComponent(voucherCode.trim().toUpperCase() || TRIAL_CODE)}&return=/license-desk`);
      return;
    }
    if (!voucherCode.trim()) return;
    setRedeeming(true);
    setVoucherStatus('idle');
    try {
      const res = await fetch(`${API_URL}/api/user/redeem-voucher`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code: voucherCode.trim().toUpperCase() }),
      });
      const data = await safeJsonParse(res);
      if (res.ok && !data.error) {
        setVoucherStatus('success');
        setVoucherMsg(`${data.tier?.toUpperCase() || 'TRIAL'} access activated for 7 days.`);
        setShowConfetti(true);
        setTimeout(() => window.location.reload(), 3500);
      } else {
        setVoucherStatus('error');
        setVoucherMsg(data.error || 'Invalid voucher code.');
      }
    } catch {
      setVoucherStatus('error');
      setVoucherMsg('Network error. Try again.');
    } finally {
      setRedeeming(false);
    }
  };

  const handleUpgrade = (tier: 'pro' | 'alpha') => {
    if (!user) {
      setPreviewPlan(tier);
      previewDialogRef.current?.showModal();
      return;
    }
    setSelectedTier(tier);
    setShowUpgrade(true);
  };

  const priceMonthly = (tier: 'pro' | 'alpha') =>
    billing === 'yearly' ? Math.round(prices[tier].yearly / 12) : prices[tier].monthly;

  return (
    <div className="bg-[var(--background)] font-sans min-h-screen pb-24 text-[var(--foreground)]">
      <SEO
        title="Pricing & License Desk"
        description="Compare Free, Pro (₹99/mo) and Alpha (₹199/mo) research memberships with 7-day ALPHA7 trial, Razorpay checkout, UPI fallback, and 48-hour refund coverage."
        url="/license-desk"
      />
      {showConfetti && <Confetti />}

      {/* HERO */}
      <div className="relative overflow-hidden bg-[var(--card)] px-4 md:px-12 pt-8 pb-10 border-b border-[var(--border)]">
        <div className="relative z-10 max-w-5xl mx-auto">
          <div className="flex justify-start mb-6">
            <button
              type="button"
              onClick={() => {
                if (window.history.length > 1) navigate(-1);
                else navigate('/analysis/');
              }}
              className="inline-flex min-h-11 items-center gap-2 px-4 py-2 bg-[var(--secondary)] hover:border-[var(--primary)] text-[var(--foreground)] rounded-xl text-xs font-bold border border-[var(--border)] transition-all shadow-sm"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Go Back</span>
            </button>
          </div>

          <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="text-center mb-8">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--secondary)] border border-[var(--border)] rounded-full mb-3">
              <Flame className="h-3.5 w-3.5 text-[var(--primary)]" />
              <span className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--primary)]">
                Plans &amp; License Desk
              </span>
            </div>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-tight text-[var(--foreground)]">
              Choose the research access <span className="text-[var(--primary)]">you need</span>
            </h1>
            <p className="mt-3 text-[var(--muted-foreground)] text-sm md:text-base max-w-2xl mx-auto leading-relaxed">
              Free ₹0, Pro ₹99/mo, or Alpha ₹199/mo. Pay securely via Razorpay (UPI, cards, netbanking) for instant activation, or use manual 12-digit UTR UPI verification as a fallback.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
          >
            <TrustStat value={`${universeCount}+`} label="Tracked NSE Symbols" icon={BarChart2} />
            <TrustStat value="10" label="Rules-based strategies" icon={Target} />
            <TrustStat value={`${REFUND_WINDOW_HOURS}h Refund`} label="Razorpay + UPI fallback" icon={ShieldCheck} />
          </motion.div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 md:px-8 space-y-12 py-12">
        {userTier !== 'free' && (
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex flex-wrap items-center justify-between gap-3 bg-[var(--primary)] text-[var(--primary-foreground)] px-6 py-4 rounded-2xl shadow-md"
          >
            <div className="flex items-center gap-3">
              <ShieldCheck className="h-5 w-5" />
              <div>
                <p className="text-xs font-bold uppercase tracking-wider">Active License</p>
                <p className="text-xs font-semibold mt-0.5">
                  {userTier.toUpperCase()} Tier — All features unlocked for your plan
                </p>
              </div>
            </div>
            <div className="px-3 py-1.5 bg-black/15 rounded-xl text-xs font-bold">Active ✓</div>
          </motion.div>
        )}

        {/* BILLING TOGGLE */}
        <div className="flex flex-col items-center space-y-3">
          <p className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider">Billing Period</p>
          <div className="flex items-center bg-[var(--card)] border border-[var(--border)] rounded-2xl p-1 shadow-sm gap-1" role="group" aria-label="Billing interval">
            {(['monthly', 'yearly'] as const).map(period => (
              <button
                key={period}
                type="button"
                aria-pressed={billing === period}
                onClick={() => setBilling(period)}
                className={`relative min-h-11 px-6 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all ${
                  billing === period
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm'
                    : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                {period}
                {period === 'yearly' && (
                  <span className="ml-2 bg-rose-700 text-white text-xs font-black px-1.5 py-0.5 rounded-full">
                    -33%
                  </span>
                )}
              </button>
            ))}
          </div>
          {billing === 'yearly' && (
            <p className="text-xs text-[var(--primary)] font-bold">
              You save {formatINR(prices.pro.monthly * 12 - prices.pro.yearly, 0)}/yr on Pro &amp;{' '}
              {formatINR(prices.alpha.monthly * 12 - prices.alpha.yearly, 0)}/yr on Alpha
            </p>
          )}
        </div>

        {/* PRICING CARDS */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* FREE */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            className="bg-[var(--card)] border border-[var(--border)] rounded-3xl p-7 flex flex-col shadow-sm"
          >
            <div className="space-y-1 mb-6">
              <Badge color="emerald">Free</Badge>
              <h2 className="text-2xl font-black text-[var(--foreground)] tracking-tight pt-2">Free Research</h2>
              <p className="text-xs text-[var(--muted-foreground)] font-bold">Start exploring without commitment</p>
            </div>
            <div className="flex items-baseline gap-1 mb-6">
              <span className="text-4xl font-black text-[var(--foreground)] tracking-tight">{formatINR(0, 0)}</span>
              <span className="text-[var(--muted-foreground)] text-xs font-bold">/ forever</span>
            </div>
            <div className="flex-1 mb-6">
              {allFeatures.slice(0, 6).map(([label, free]) => (
                <FeatureRow key={label as string} feature={label as string} included={!!free} />
              ))}
              <p className="text-xs font-bold text-[var(--muted-foreground)] pt-3">
                + {allFeatures.length - 6} Pro &amp; Alpha features locked
              </p>
            </div>
            {userTier === 'free' && user ? (
              <div className="w-full min-h-11 flex items-center justify-center rounded-2xl text-xs font-bold uppercase tracking-wider border border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]">
                ✓ Current Plan
              </div>
            ) : (
              <Link
                to="/analysis/"
                className="w-full min-h-11 flex items-center justify-center rounded-2xl text-xs font-bold uppercase tracking-wider border border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)] hover:border-[var(--primary)]"
              >
                Explore Free Reports
              </Link>
            )}
          </motion.div>

          {/* PRO */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className={`bg-[var(--card)] border-2 rounded-3xl p-7 flex flex-col shadow-sm transition-all ${
              isActive('pro') && userTier !== 'alpha'
                ? 'border-[var(--primary)] shadow-lg'
                : 'border-[var(--border)] hover:border-[var(--primary)]'
            }`}
          >
            <div className="space-y-1 mb-6">
              <div className="flex items-center justify-between">
                <Badge color="emerald">
                  <Zap className="h-3 w-3 text-[var(--primary)]" /> Pro
                </Badge>
                {isActive('pro') && userTier === 'pro' && (
                  <span className="text-xs font-bold text-[var(--primary)] bg-[var(--secondary)] px-2.5 py-0.5 rounded-full border border-[var(--border)]">
                    Active
                  </span>
                )}
              </div>
              <h2 className="text-2xl font-black text-[var(--foreground)] tracking-tight pt-2">Pro Execution</h2>
              <p className="text-xs text-[var(--muted-foreground)] font-bold">Structural patterns &amp; scanners</p>
            </div>
            <div className="flex items-baseline gap-1 mb-1">
              <span className="text-4xl font-black text-[var(--foreground)] tracking-tight">{formatINR(priceMonthly('pro'), 0)}</span>
              <span className="text-[var(--muted-foreground)] text-xs font-bold">/mo</span>
            </div>
            {billing === 'yearly' && (
              <p className="text-xs font-bold text-[var(--muted-foreground)] mb-5">
                Billed {formatINR(prices.pro.yearly, 0)}/yr
              </p>
            )}
            <div className="flex-1 mb-6 mt-4">
              {allFeatures.slice(0, 12).map(([label, , pro]) => (
                <FeatureRow key={label as string} feature={label as string} included={!!pro} />
              ))}
            </div>
            {isActive('pro') && userTier !== 'alpha' ? (
              <div className="w-full min-h-11 flex items-center justify-center bg-[var(--secondary)] border border-[var(--border)] text-[var(--foreground)] rounded-2xl text-xs font-bold uppercase tracking-wider">
                ✓ Active License
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleUpgrade('pro')}
                className="w-full min-h-11 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-2xl text-xs font-bold uppercase tracking-wider shadow-sm flex items-center justify-center gap-2 transition-all"
              >
                {user ? 'Unlock Pro' : 'Preview Pro Checkout'} <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </motion.div>

          {/* ALPHA */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.15 }}
            className={`relative bg-[var(--card)] border-2 rounded-3xl p-7 flex flex-col transition-all overflow-hidden ${
              isActive('alpha')
                ? 'border-[var(--primary)] shadow-lg'
                : 'border-[var(--primary)]/60 hover:border-[var(--primary)]'
            }`}
          >
            <div className="mb-3 flex items-center justify-between">
              <Badge color="amber">
                <Crown className="h-3 w-3 text-[var(--warning)]" /> Alpha · Popular
              </Badge>
              {isActive('alpha') && (
                <span className="text-xs font-bold text-[var(--primary)] bg-[var(--secondary)] px-2.5 py-0.5 rounded-full border border-[var(--border)]">
                  Active
                </span>
              )}
            </div>

            <div className="space-y-1 mb-6">
              <h2 className="text-2xl font-black text-[var(--foreground)] tracking-tight">Alpha Priority</h2>
              <p className="text-xs text-[var(--muted-foreground)] font-bold">Full terminal &amp; Alpha Hub baskets</p>
            </div>

            <div className="flex items-baseline gap-1 mb-1">
              <span className="text-4xl font-black text-[var(--foreground)] tracking-tight">{formatINR(priceMonthly('alpha'), 0)}</span>
              <span className="text-[var(--muted-foreground)] text-xs font-bold">/mo</span>
            </div>
            {billing === 'yearly' && (
              <p className="text-xs font-bold text-[var(--muted-foreground)] mb-5">
                Billed {formatINR(prices.alpha.yearly, 0)}/yr
              </p>
            )}

            <div className="flex-1 mb-6 mt-4">
              {allFeatures.map(([label, , , alpha]) => (
                <FeatureRow key={label as string} feature={label as string} included={!!alpha} />
              ))}
            </div>

            {isActive('alpha') ? (
              <div className="w-full min-h-11 flex items-center justify-center bg-[var(--secondary)] border border-[var(--border)] text-[var(--foreground)] rounded-2xl text-xs font-bold uppercase tracking-wider">
                ✓ Active License
              </div>
            ) : (
              <button
                type="button"
                onClick={() => handleUpgrade('alpha')}
                className="w-full min-h-11 py-3.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-2xl text-xs font-bold uppercase tracking-wider shadow-sm flex items-center justify-center gap-2 transition-all"
              >
                <Zap className="h-4 w-4" />
                {user ? 'Unlock Alpha Access' : `Start 7-Day ${TRIAL_CODE} / Checkout`}
              </button>
            )}
          </motion.div>
        </div>

        {/* UNIFIED BILLING & REFUND POLICY (P0-05) */}
        <section className="rounded-3xl border border-[var(--border)] bg-[var(--secondary)] p-6 sm:p-8 space-y-3">
          <h2 className="text-lg font-black text-[var(--foreground)]">
            Unified Billing &amp; {REFUND_WINDOW_HOURS}-Hour Refund Assurance
          </h2>
          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            Payments are processed via <strong className="text-[var(--foreground)]">{PAYMENT_PROCESSOR}</strong> (UPI, debit/credit cards, netbanking) for automatic activation upon server verification, with manual 12-digit UTR UPI verification available as a fallback.
          </p>
          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            Trial-to-paid upgrades qualify for a full refund within <strong className="text-[var(--foreground)]">{REFUND_WINDOW_HOURS} hours</strong> of charge by writing to{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="underline font-bold text-[var(--primary)]">
              {SUPPORT_EMAIL}
            </a>
            . Renewal can be cancelled anytime before the next billing cycle. Read full{' '}
            <Link to="/terms" className="underline font-bold text-[var(--primary)]">Terms of Service</Link>.
          </p>
        </section>

        {/* FEATURE COMPARISON TABLE */}
        <section className="bg-[var(--card)] rounded-3xl border border-[var(--border)] shadow-sm overflow-hidden">
          <div className="px-6 sm:px-8 py-6 border-b border-[var(--border)]">
            <h2 className="text-lg font-black text-[var(--foreground)]">Full Feature Comparison</h2>
            <p className="text-xs text-[var(--muted-foreground)] font-bold mt-1">Every strategy unlocked per tier</p>
          </div>
          <div className="table-wrapper border-0 rounded-none" tabIndex={0} role="region" aria-labelledby="tier-comparison-caption">
            <table className="audit-table">
              <caption id="tier-comparison-caption" className="sr-only">
                Comparison of Free, Pro, and Alpha research membership features
              </caption>
              <thead>
                <tr>
                  <th scope="col">Feature</th>
                  <th scope="col">Free (₹0)</th>
                  <th scope="col">Pro (₹99/mo)</th>
                  <th scope="col">Alpha (₹199/mo)</th>
                </tr>
              </thead>
              <tbody>
                {allFeatures.map(([label, free, pro, alpha]) => (
                  <tr key={label as string}>
                    <th scope="row">{label as string}</th>
                    <td data-label="Free">
                      {free ? <Check className="h-4 w-4 text-[var(--success)]" aria-label="Included" /> : <X className="h-4 w-4 text-[var(--muted-foreground)] opacity-50" aria-label="Not included" />}
                    </td>
                    <td data-label="Pro">
                      {pro ? <Check className="h-4 w-4 text-[var(--success)]" aria-label="Included" /> : <X className="h-4 w-4 text-[var(--muted-foreground)] opacity-50" aria-label="Not included" />}
                    </td>
                    <td data-label="Alpha">
                      {alpha ? <Check className="h-4 w-4 text-[var(--success)]" aria-label="Included" /> : <X className="h-4 w-4 text-[var(--muted-foreground)] opacity-50" aria-label="Not included" />}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* VOUCHER SECTION */}
        <section className="bg-[var(--card)] rounded-3xl border border-[var(--border)] p-6 sm:p-8 shadow-sm space-y-6">
          <div className="p-4 bg-[var(--secondary)] border border-[var(--border)] rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[var(--primary)] text-[var(--primary-foreground)] flex items-center justify-center text-sm font-bold shrink-0">
                7
              </div>
              <div className="text-left">
                <h3 className="text-xs font-bold uppercase text-[var(--foreground)] tracking-wider">Free 7-Day Alpha Trial Offer</h3>
                <p className="text-xs font-semibold text-[var(--muted-foreground)] mt-0.5 leading-snug">
                  Unlock all strategies and the Alpha Hub for 7 days with code <strong className="text-[var(--primary)]">{TRIAL_CODE}</strong> (no card required).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setVoucherCode(TRIAL_CODE);
                setVoucherStatus('idle');
              }}
              className="w-full sm:w-auto min-h-11 px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-xl text-xs font-bold transition-all shrink-0 text-center"
            >
              Apply {TRIAL_CODE}
            </button>
          </div>

          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pt-4 border-t border-[var(--border)]">
            <div className="space-y-1 text-left">
              <label htmlFor="voucher-code-input" className="flex items-center gap-2 text-xs font-bold text-[var(--foreground)] uppercase tracking-wider">
                <Gift className="h-4 w-4 text-[var(--primary)]" />
                <span>Have a Voucher Code?</span>
              </label>
              <p className="text-xs text-[var(--muted-foreground)] font-medium">Redeem for instant 7-day trial access — no payment needed</p>
            </div>
            <div className="flex items-center gap-3 w-full md:w-auto">
              <div
                className={`flex items-center bg-[var(--background)] border-2 rounded-2xl px-4 py-2 gap-3 flex-1 md:w-72 transition-all ${
                  voucherStatus === 'success'
                    ? 'border-[var(--success)]'
                    : voucherStatus === 'error'
                      ? 'border-[var(--error)]'
                      : 'border-[var(--border)] focus-within:border-[var(--primary)]'
                }`}
              >
                <Gift className="h-4 w-4 text-[var(--muted-foreground)] shrink-0" />
                <input
                  id="voucher-code-input"
                  type="text"
                  placeholder="ENTER VOUCHER CODE"
                  value={voucherCode}
                  onChange={e => {
                    setVoucherCode(e.target.value.toUpperCase());
                    setVoucherStatus('idle');
                  }}
                  className="bg-transparent text-xs font-bold outline-none flex-1 min-h-9 placeholder:text-[var(--placeholder)] text-[var(--foreground)]"
                />
              </div>
              <button
                type="button"
                onClick={handleRedeemVoucher}
                disabled={redeeming || !voucherCode.trim()}
                className="min-h-11 px-6 py-2.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-2xl text-xs font-bold uppercase tracking-wider disabled:opacity-40 transition-all"
              >
                {redeeming ? '...' : 'Apply'}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {voucherStatus !== 'idle' && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className={`p-4 rounded-2xl text-xs font-bold ${
                  voucherStatus === 'success'
                    ? 'bg-[var(--secondary)] text-[var(--success)]'
                    : 'bg-[var(--secondary)] text-[var(--error)]'
                }`}
              >
                {voucherMsg}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* WHATSAPP SUPPORT */}
        <section className="bg-[var(--secondary)] border border-[var(--border)] rounded-3xl p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-sm">
          <div className="text-left space-y-1">
            <h2 className="text-sm font-bold text-[var(--foreground)] uppercase tracking-wider">Need Custom Activation or Assistance?</h2>
            <p className="text-xs text-[var(--muted-foreground)] font-medium">
              Chat directly with our support desk or email {SUPPORT_EMAIL} for invoice/activation help.
            </p>
          </div>
          <a
            href={waLink('Hi Admin, I am on the License Desk page and want assistance with activation.')}
            target="_blank"
            rel="noreferrer"
            className="w-full md:w-auto min-h-11 inline-flex items-center justify-center px-6 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-xl text-xs font-bold text-center whitespace-nowrap"
          >
            Chat with Support (WhatsApp)
          </a>
        </section>
      </div>

      {/* Native <dialog> Pre-Login Checkout / Trial Preview */}
      <dialog
        ref={previewDialogRef}
        aria-labelledby="checkout-preview-title"
        className="m-auto rounded-3xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] p-6 sm:p-8 max-w-md w-[calc(100%-2rem)] shadow-2xl backdrop:bg-slate-950/60"
      >
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider">Pre-Login Preview</span>
              <h2 id="checkout-preview-title" className="text-xl font-black mt-1">
                {previewPlan === 'alpha' ? 'Alpha Priority' : 'Pro Execution'} ·{' '}
                {billing === 'yearly'
                  ? `${formatINR(prices[previewPlan].yearly, 0)}/yr`
                  : `${formatINR(prices[previewPlan].monthly, 0)}/mo`}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => previewDialogRef.current?.close()}
              aria-label="Close preview"
              className="min-h-11 min-w-11 flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            Sign in or create a free account to open {PAYMENT_PROCESSOR} checkout (with manual 12-digit UTR UPI fallback) or start a free 7-day trial with code{' '}
            <strong className="text-[var(--foreground)]">{TRIAL_CODE}</strong>. Trial-to-paid upgrades carry a {REFUND_WINDOW_HOURS}-hour full refund guarantee.
          </p>

          <div className="flex flex-col sm:flex-row gap-2 pt-2">
            <Link
              to={`/login?trial=${TRIAL_CODE}&tier=${previewPlan}&return=/license-desk`}
              onClick={() => previewDialogRef.current?.close()}
              className="flex-1 min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] px-4 py-2.5 text-xs font-bold text-[var(--primary-foreground)]"
            >
              Continue to Login ({TRIAL_CODE})
            </Link>
            <button
              type="button"
              onClick={() => previewDialogRef.current?.close()}
              className="min-h-11 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-4 py-2.5 text-xs font-bold text-[var(--foreground)]"
            >
              Close Preview
            </button>
          </div>
        </div>
      </dialog>

      <UpgradeModal
        isOpen={showUpgrade}
        onClose={() => setShowUpgrade(false)}
        requiredTier={selectedTier}
        userEmail={user?.email}
        initialBillingCycle={billing}
      />
    </div>
  );
};

export default MembershipPage;
