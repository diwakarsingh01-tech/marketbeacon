import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  ShieldCheck,
  Zap,
  ChevronRight,
  Check,
  Send,
  MessageSquare,
  Copy,
  Smartphone,
  ExternalLink,
} from 'lucide-react';
import { safeJsonParse, getApiUrl } from '../../lib/api-utils';
import {
  PAYMENT_PROCESSOR,
  REFUND_WINDOW_HOURS,
  SUPPORT_EMAIL,
  TRIAL_CODE,
  waLink,
} from '../../lib/constants';
import { Confetti } from '../ui/Confetti';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  requiredTier: 'pro' | 'alpha';
  userEmail?: string;
  initialBillingCycle?: 'monthly' | 'yearly';
}

const API_URL = getApiUrl();

const UpgradeModal: React.FC<UpgradeModalProps> = ({
  isOpen,
  onClose,
  requiredTier,
  userEmail,
  initialBillingCycle = 'yearly',
}) => {
  const { user, refreshAuth } = useAuth();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<'plan' | 'payment'>('plan');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const userTier = user?.tier || 'free';
  const [selectedTier, setSelectedTier] = useState<'pro' | 'alpha'>(() =>
    userTier === 'pro' ? 'alpha' : requiredTier,
  );
  const [transactionId, setTransactionId] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [copied, setCopied] = useState(false);
  const [voucherCode, setVoucherCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (isOpen) {
      setSelectedTier(userTier === 'pro' ? 'alpha' : requiredTier);
      setBillingCycle(initialBillingCycle);
      setStep('plan');
      setPaymentError(null);
      setIsSuccess(false);
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [initialBillingCycle, isOpen, requiredTier, userTier]);

  const handleRedeemVoucher = async (codeToUse?: string) => {
    const code = codeToUse || voucherCode;
    if (!code.trim()) return;
    setRedeeming(true);
    setVoucherError(null);
    try {
      const response = await fetch(`${API_URL}/api/user/redeem-voucher`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ code: code.trim().toUpperCase() }),
      });

      const data = await safeJsonParse(response);
      if (
        response.status === 401 ||
        response.status === 403 ||
        data?.error === 'Invalid token.' ||
        data?.error === 'Access denied.'
      ) {
        window.location.href = `/login?trial=${encodeURIComponent(code.trim().toUpperCase())}&return=/license-desk`;
        return;
      }
      if (response.ok && !data.error) {
        setIsSuccess(true);
        setTimeout(() => {
          window.location.reload();
        }, 3000);
      } else {
        setVoucherError(data.error || 'Redemption failed.');
      }
    } catch {
      setVoucherError('Network error. Please try again.');
    } finally {
      setRedeeming(false);
    }
  };

  if (!isOpen) return null;

  const tiers = {
    pro: {
      name: 'PRO Access',
      monthly: '₹99',
      yearly: '₹799',
      features: [
        'Everything in Free',
        'Structural Pivot Patterns',
        'Dynamic Reversal Matrix',
        'Annual Range Tracking',
        'Quantum Stacking Engine',
      ],
      color: 'bg-emerald-800',
    },
    alpha: {
      name: 'ALPHA Access',
      monthly: '₹199',
      yearly: '₹1,599',
      features: [
        'Everything in PRO',
        'Velocity Retest Strategy',
        'Deep Recovery Audit (67%)',
        'Supply-Demand Core Logic',
        'Priority Alpha Strategy Triggers',
      ],
      color: 'bg-slate-900',
    },
  };

  const currentTier = tiers[selectedTier];
  const currentPrice = billingCycle === 'monthly' ? currentTier.monthly : currentTier.yearly;

  const handleSubmitTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transactionId) return;

    if (!/^\d{12}$/.test(transactionId)) {
      toast('Invalid Transaction ID. Please enter the 12-digit UTR number provided by your UPI app.');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/api/user/upgrade-request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          requested_tier: selectedTier,
          billing_cycle: billingCycle,
          transaction_id: transactionId,
        }),
      });

      const data = await safeJsonParse(response);
      if (
        response.status === 401 ||
        response.status === 403 ||
        data?.error === 'Invalid token.' ||
        data?.error === 'Access denied.'
      ) {
        window.location.href = '/login?return=/license-desk';
        return;
      }
      if (response.ok && !data.error) {
        setIsSuccess(true);
      } else {
        toast(data.error || 'Submission failed.');
      }
    } catch {
      toast('Network Error. Please try again or contact support.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openWhatsApp = () => {
    const text = `Hi Admin, I have paid ${currentPrice} for MarketBeacon ${currentTier.name} (${billingCycle}). My Email: ${userEmail}. Transaction ID: ${transactionId || 'Pending Verification'}`;
    window.open(waLink(text), '_blank');
  };

  const upiId = 'diwakarsingh01.tech@okaxis';

  const handleCopyUPI = () => {
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const amountVal = currentPrice.replace(/[₹,]/g, '');
  const upiLink = `upi://pay?pa=${upiId}&pn=MarketBeacon&am=${amountVal}&cu=INR&tn=MB_${selectedTier.toUpperCase()}_${billingCycle.toUpperCase()}`;

  const loadRazorpay = async () => {
    if (window.Razorpay) return true;
    return new Promise<boolean>((resolve) => {
      const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
      if (existing) {
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.head.appendChild(script);
    });
  };

  const handleRazorpayCheckout = async () => {
    setCheckoutLoading(true);
    setPaymentError(null);
    try {
      const loaded = await loadRazorpay();
      if (!loaded || !window.Razorpay) {
        throw new Error('Secure checkout could not load. Check your connection and try again.');
      }
      const orderRes = await fetch(`${API_URL}/api/payments/razorpay/order`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ requested_tier: selectedTier, billing_cycle: billingCycle }),
      });
      const order = await safeJsonParse(orderRes);
      if (!orderRes.ok || order.error) throw new Error(order.error || 'Could not create payment order.');
      const checkout = new window.Razorpay({
        key: order.key_id,
        amount: order.amount,
        currency: order.currency,
        name: 'MarketBeacon Pro',
        description: `${selectedTier.toUpperCase()} · ${billingCycle}`,
        order_id: order.order_id,
        prefill: {
          name: order.customer?.name || user?.name || '',
          email: order.customer?.email || userEmail || '',
        },
        theme: { color: '#047857' },
        retry: { enabled: true, max_count: 2 },
        modal: { ondismiss: () => setCheckoutLoading(false), confirm_close: true },
        handler: async (payment: any) => {
          try {
            const verifyRes = await fetch(`${API_URL}/api/payments/razorpay/verify`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              credentials: 'include',
              body: JSON.stringify(payment),
            });
            const verified = await safeJsonParse(verifyRes);
            if (!verifyRes.ok || verified.error) throw new Error(verified.error || 'Payment verification failed.');
            await refreshAuth();
            setIsSuccess(true);
          } catch (error: any) {
            setPaymentError(error.message || 'Payment verification failed. Contact support with your payment ID.');
          } finally {
            setCheckoutLoading(false);
          }
        },
      });
      checkout.on('payment.failed', (response: any) => {
        setPaymentError(response?.error?.description || 'Payment failed. No access change was made.');
        setCheckoutLoading(false);
      });
      checkout.open();
    } catch (error: any) {
      setPaymentError(error.message || 'Could not start secure checkout.');
      setCheckoutLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="upgrade-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto p-0 bg-transparent border-0 max-w-5xl w-[calc(100%-2rem)] backdrop:bg-slate-950/65 backdrop:backdrop-blur-sm"
    >
      {isSuccess && <Confetti />}
      <div className="bg-[var(--card)] text-[var(--foreground)] border border-[var(--border)] w-full rounded-[2rem] shadow-2xl flex flex-col md:flex-row overflow-hidden max-h-[92dvh]">
        {/* Left: Plan summary */}
        <div className={`hidden md:flex md:w-5/12 p-8 lg:p-10 text-white flex-col justify-between relative overflow-hidden ${currentTier.color} transition-colors duration-300 shrink-0`}>
          <div className="space-y-6 relative z-10">
            <div className="h-14 w-14 bg-white/15 rounded-2xl flex items-center justify-center">
              {selectedTier === 'alpha' ? <ShieldCheck className="h-8 w-8" /> : <Zap className="h-8 w-8" />}
            </div>

            <div>
              <h2 className="text-2xl lg:text-3xl font-black tracking-tight">{currentTier.name}</h2>
              <p className="text-slate-200 text-xs font-bold uppercase tracking-[0.18em] mt-2">
                Educational Research License
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-white/15">
              {currentTier.features.map(f => (
                <div key={f} className="flex items-center space-x-3">
                  <Check className="h-4 w-4 text-emerald-300 shrink-0" />
                  <span className="text-xs font-bold text-white">{f}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 pt-8 space-y-2">
            <div className="flex items-baseline space-x-2">
              <span className="text-4xl lg:text-5xl font-black tracking-tight">{currentPrice}</span>
              <span className="text-slate-200 font-bold text-xs">/{billingCycle === 'monthly' ? 'mo' : 'yr'}</span>
            </div>
            <p className="text-xs text-slate-200">
              {REFUND_WINDOW_HOURS}-hour full refund on trial-to-paid upgrades · Cancel renewal anytime.
            </p>
          </div>
        </div>

        {/* Right: Checkout / UPI / Voucher */}
        <div className="md:w-7/12 p-6 md:p-10 bg-[var(--card)] flex flex-col overflow-y-auto">
          <div className={`flex md:hidden items-center justify-between rounded-2xl p-4 mb-5 text-white ${currentTier.color}`}>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-200">Selected Plan</p>
              <p className="text-base font-black">
                {currentTier.name} · {currentPrice}/{billingCycle === 'monthly' ? 'mo' : 'yr'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close upgrade modal"
              className="min-h-11 min-w-11 flex items-center justify-center bg-white/15 hover:bg-white/25 rounded-xl transition-colors"
            >
              <X className="h-5 w-5 text-white" />
            </button>
          </div>

          <div className="hidden md:flex justify-end mb-4">
            <button
              type="button"
              onClick={onClose}
              aria-label="Close upgrade modal"
              className="min-h-11 min-w-11 flex items-center justify-center hover:bg-[var(--secondary)] rounded-full transition-colors text-[var(--muted-foreground)]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {isSuccess ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-8">
              <div className="h-16 w-16 bg-[var(--secondary)] text-[var(--success)] rounded-full flex items-center justify-center">
                <Check className="h-8 w-8" />
              </div>
              <div className="space-y-2">
                <h2 id="upgrade-modal-title" className="text-2xl font-bold text-[var(--foreground)]">
                  Submission Logged
                </h2>
                <p className="text-sm text-[var(--muted-foreground)] leading-relaxed max-w-sm px-4">
                  Your {currentTier.name} activation is confirmed or queued for verification.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-h-11 w-full md:w-auto px-10 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-2xl text-xs font-bold uppercase tracking-wider"
              >
                Return to Terminal
              </button>
            </div>
          ) : step === 'plan' ? (
            <div className="flex-1 flex flex-col justify-center space-y-6 pb-4">
              <div className="space-y-1 text-center md:text-left">
                <span className="text-xs font-bold text-[var(--primary)] uppercase tracking-[0.2em]">Step 1: Select Plan</span>
                <h2 id="upgrade-modal-title" className="text-2xl md:text-3xl font-black text-[var(--foreground)]">
                  Upgrade Your Research Access
                </h2>
              </div>

              <div className="flex justify-center md:justify-start">
                <div className="flex bg-[var(--secondary)] p-1 rounded-2xl border border-[var(--border)] w-fit gap-1" role="group" aria-label="Billing cycle">
                  <button
                    type="button"
                    aria-pressed={billingCycle === 'monthly'}
                    onClick={() => setBillingCycle('monthly')}
                    className={`min-h-11 px-5 py-2 rounded-xl text-xs font-bold transition-all ${
                      billingCycle === 'monthly'
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                        : 'text-[var(--muted-foreground)]'
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    aria-pressed={billingCycle === 'yearly'}
                    onClick={() => setBillingCycle('yearly')}
                    className={`min-h-11 px-5 py-2 rounded-xl text-xs font-bold transition-all ${
                      billingCycle === 'yearly'
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                        : 'text-[var(--muted-foreground)]'
                    }`}
                  >
                    Yearly (-33%)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {Object.entries(tiers).map(([id, t]) => {
                  const tierWeights: Record<string, number> = { free: 0, pro: 1, alpha: 2 };
                  const isOptionDisabled = (tierWeights[userTier] || 0) >= (tierWeights[id] || 0);

                  return (
                    <button
                      key={id}
                      type="button"
                      disabled={isOptionDisabled}
                      onClick={() => setSelectedTier(id as 'pro' | 'alpha')}
                      className={`w-full p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between ${
                        selectedTier === id
                          ? 'border-[var(--primary)] bg-[var(--secondary)]'
                          : 'border-[var(--border)] bg-[var(--background)] hover:border-[var(--primary)]/50'
                      } ${isOptionDisabled ? 'opacity-45 cursor-not-allowed' : ''}`}
                    >
                      <div className="space-y-1">
                        <span className="text-sm font-bold text-[var(--foreground)]">
                          {t.name} {isOptionDisabled && '(Owned)'}
                        </span>
                        <p className="text-xs font-medium text-[var(--muted-foreground)]">
                          {isOptionDisabled
                            ? 'Active or higher plan already owned'
                            : id === 'pro'
                              ? 'Structural Patterns & ABCD Ladder'
                              : 'Full Terminal & Alpha Hub Baskets'}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-lg font-black text-[var(--foreground)] block">
                          {billingCycle === 'monthly' ? t.monthly : t.yearly}
                        </span>
                        <span className="text-xs text-[var(--muted-foreground)] uppercase">{billingCycle}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Voucher Section */}
              <div className="border-t border-[var(--border)] pt-5 space-y-3">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                  <div className="text-left">
                    <label htmlFor="upgrade-voucher-input" className="text-xs font-bold text-[var(--foreground)] uppercase tracking-wider block">
                      Have a Trial Voucher?
                    </label>
                    <span className="text-xs text-[var(--muted-foreground)] block mt-0.5">
                      Claim instant 7-day trial access (no card required)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRedeemVoucher(TRIAL_CODE)}
                    disabled={redeeming}
                    className="w-full sm:w-auto min-h-11 px-4 py-2 bg-[var(--secondary)] border border-[var(--border)] hover:border-[var(--primary)] text-[var(--primary)] rounded-xl text-xs font-bold transition-all text-center shrink-0"
                  >
                    {redeeming ? '...' : `Claim ${TRIAL_CODE} Trial`}
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="upgrade-voucher-input"
                    type="text"
                    placeholder="ENTER VOUCHER CODE"
                    value={voucherCode}
                    onChange={(e) => {
                      setVoucherCode(e.target.value.toUpperCase());
                      setVoucherError(null);
                    }}
                    className="min-h-11 bg-[var(--background)] border border-[var(--border)] rounded-xl px-3.5 py-2 text-xs font-bold outline-none flex-1 focus:border-[var(--primary)] text-[var(--foreground)] placeholder:text-[var(--placeholder)]"
                  />
                  <button
                    type="button"
                    onClick={() => handleRedeemVoucher()}
                    disabled={redeeming || !voucherCode.trim()}
                    className="min-h-11 px-5 py-2 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-xl text-xs font-bold hover:bg-[var(--primary-hover)] transition-all disabled:opacity-40"
                  >
                    {redeeming ? '...' : 'Apply'}
                  </button>
                </div>
                {voucherError && <p className="text-xs font-semibold text-[var(--error)] text-left">{voucherError}</p>}
              </div>

              {paymentError && (
                <div className="rounded-xl border border-[var(--error)]/40 bg-[var(--secondary)] p-3 text-xs font-bold text-[var(--error)]" role="alert">
                  {paymentError}
                </div>
              )}

              <button
                type="button"
                onClick={handleRazorpayCheckout}
                disabled={checkoutLoading}
                className="w-full min-h-11 py-4 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-2 transition-all shadow-sm"
              >
                <span>{checkoutLoading ? 'Opening secure checkout…' : `Pay ${currentPrice} via Razorpay`}</span>
                <ChevronRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => setStep('payment')}
                className="w-full min-h-11 text-center text-xs font-bold text-[var(--muted-foreground)] hover:text-[var(--foreground)] underline"
              >
                Razorpay unavailable? Use manual UPI verification
              </button>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-3.5 text-xs leading-5 text-[var(--muted-foreground)]">
                Processed via {PAYMENT_PROCESSOR}. Trial-to-paid upgrades are eligible for a full refund within{' '}
                <strong className="text-[var(--foreground)]">{REFUND_WINDOW_HOURS} hours</strong> via{' '}
                <a href={`mailto:${SUPPORT_EMAIL}`} className="underline text-[var(--primary)]">{SUPPORT_EMAIL}</a>. Cancel anytime.
              </div>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center space-y-6 pb-4">
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-xs font-bold text-[var(--primary)] uppercase tracking-[0.2em]">Step 2: Manual UPI</span>
                  <h2 id="upgrade-modal-title" className="text-xl md:text-2xl font-bold text-[var(--foreground)]">
                    Scan &amp; Pay via UPI
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('plan')}
                  className="min-h-11 px-3 text-xs font-bold text-[var(--muted-foreground)] hover:text-[var(--foreground)] underline"
                >
                  Change Plan
                </button>
              </div>

              <div className="flex flex-col md:flex-row items-center gap-6 p-5 bg-[var(--secondary)] rounded-3xl border border-[var(--border)]">
                <div className="w-36 h-36 bg-white p-2 rounded-2xl flex items-center justify-center border border-[var(--border)] shrink-0">
                  <img src="/qr-code.png" className="w-full h-full object-contain" alt="MarketBeacon UPI Payment QR Code" loading="lazy" decoding="async" />
                </div>
                <div className="space-y-3 flex-1 text-center md:text-left w-full">
                  <div>
                    <span className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider block">
                      Fixed Plan Amount ({billingCycle})
                    </span>
                    <p className="text-3xl font-black text-[var(--primary)] mt-1">{currentPrice}</p>
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-xs font-bold text-[var(--muted-foreground)] block">Transfer to UPI ID</span>
                    <div className="flex items-center justify-between bg-[var(--card)] border border-[var(--border)] rounded-xl p-2 max-w-sm mx-auto md:mx-0">
                      <span className="text-xs font-mono font-bold text-[var(--foreground)] select-all">{upiId}</span>
                      <button
                        type="button"
                        onClick={handleCopyUPI}
                        aria-label="Copy UPI ID"
                        className="min-h-11 min-w-11 flex items-center justify-center rounded-lg bg-[var(--secondary)] text-[var(--foreground)]"
                      >
                        {copied ? <Check className="h-4 w-4 text-[var(--success)]" /> : <Copy className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <a
                    href={upiLink}
                    className="inline-flex min-h-11 items-center gap-2 px-4 py-2 bg-[var(--card)] text-[var(--primary)] border border-[var(--border)] rounded-xl text-xs font-bold"
                  >
                    <Smartphone className="h-4 w-4" />
                    <span>Pay via UPI App</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>

              <form onSubmit={handleSubmitTransaction} className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex justify-between items-center">
                    <label htmlFor="upgrade-utr-input" className="text-xs font-bold text-[var(--foreground)] uppercase tracking-wider block">
                      Transaction UTR (12 Digits)
                    </label>
                    {transactionId && (
                      <span className={`text-xs font-bold ${/^\d{12}$/.test(transactionId) ? 'text-[var(--success)]' : 'text-[var(--error)]'}`}>
                        {/^\d{12}$/.test(transactionId) ? '✓ UTR format valid' : `${transactionId.length} / 12 Digits`}
                      </span>
                    )}
                  </div>
                  <input
                    id="upgrade-utr-input"
                    type="text"
                    placeholder="Enter 12-digit UTR Number"
                    required
                    maxLength={12}
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value.replace(/\D/g, ''))}
                    className="w-full min-h-11 bg-[var(--background)] border-2 border-[var(--border)] rounded-2xl px-4 py-3 text-sm font-bold text-[var(--foreground)] focus:border-[var(--primary)] outline-none"
                  />
                  <p className="text-xs text-[var(--muted-foreground)] leading-relaxed">
                    Find the 12-digit UTR/Ref number in your payment receipt. Access starts after verification.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <button
                    type="submit"
                    disabled={isSubmitting || !/^\d{12}$/.test(transactionId)}
                    className="min-h-11 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-2 disabled:opacity-40"
                  >
                    <Send className="h-4 w-4" />
                    <span>{isSubmitting ? 'Verifying...' : 'Submit Proof'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={openWhatsApp}
                    className="min-h-11 py-3 bg-[var(--secondary)] border border-[var(--border)] hover:border-[var(--primary)] text-[var(--foreground)] rounded-2xl text-xs font-bold uppercase tracking-wider flex items-center justify-center space-x-2"
                  >
                    <MessageSquare className="h-4 w-4" />
                    <span>Send WhatsApp</span>
                  </button>
                </div>
              </form>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-4 text-xs leading-5 text-[var(--muted-foreground)]">
                Manual UPI requests remain pending until the payment reference is checked. {PAYMENT_PROCESSOR} payments activate automatically after server verification. {REFUND_WINDOW_HOURS}-hour refund policy applies to trial-to-paid upgrades.
              </div>
            </div>
          )}
        </div>
      </div>
    </dialog>
  );
};

export default UpgradeModal;
