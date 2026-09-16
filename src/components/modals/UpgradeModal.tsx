import React, { useEffect, useState } from 'react';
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
  ExternalLink
} from 'lucide-react';

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
  requiredTier: 'pro' | 'alpha';
  userEmail?: string;
  initialBillingCycle?: 'monthly' | 'yearly';
}

import { safeJsonParse, getApiUrl } from '../../lib/api-utils';
import { waLink } from '../../lib/constants';
import { Confetti } from '../ui/Confetti';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';

const API_URL = getApiUrl();

const UpgradeModal: React.FC<UpgradeModalProps> = ({ isOpen, onClose, requiredTier, userEmail, initialBillingCycle = 'yearly' }) => {
  const { user, refreshAuth } = useAuth();
  const [step, setStep] = useState<'plan' | 'payment'>('plan');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'yearly'>('yearly');
  const userTier = user?.tier || 'free';
  const [selectedTier, setSelectedTier] = useState<'pro' | 'alpha'>(() => {
    if (userTier === 'pro') return 'alpha';
    return requiredTier;
  });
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
    if (!isOpen) return;
    setSelectedTier(userTier === 'pro' ? 'alpha' : requiredTier);
    setBillingCycle(initialBillingCycle);
    setStep('plan');
    setPaymentError(null);
    setIsSuccess(false);
  }, [initialBillingCycle, isOpen, requiredTier, userTier]);

  const handleRedeemVoucher = async (codeToUse?: string) => {
    const code = codeToUse || voucherCode;
    if (!code.trim()) return;
    setRedeeming(true);
    setVoucherError(null);
    try {
      const response = await fetch(`${API_URL}/api/user/redeem-voucher`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ code: code.trim().toUpperCase() })
      });
      
      const data = await safeJsonParse(response);
      if (response.status === 401 || response.status === 403 || data?.error === 'Invalid token.' || data?.error === 'Access denied.') {
        window.location.href = '/login';
        return;
      }
      if (response.ok && !data.error) {
        setIsSuccess(true);
        setTimeout(() => {
          window.location.reload();
        }, 3000);
      } else {
        setVoucherError(data.error || "Redemption failed.");
      }
    } catch (err) {
      setVoucherError("Network error. Please try again.");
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
        'Quantum Stacking Engine'
      ],
      color: 'bg-blue-600'
    },
    alpha: {
      name: 'ALPHA Access',
      monthly: '₹199',
      yearly: '₹1599',
      features: [
        'Everything in PRO',
        'Velocity Retest Strategy',
        'Deep Recovery Audit (67%)',
        'Supply-Demand Core Logic',
        'Priority Alpha Strategy Triggers'
      ],
      color: 'bg-slate-900'
    }
  };

  const currentTier = tiers[selectedTier];
  const currentPrice = billingCycle === 'monthly' ? currentTier.monthly : currentTier.yearly;

  const handleSubmitTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transactionId) return;

    // Client-side Validation: Must be 12 digits
    if (!/^\d{12}$/.test(transactionId)) {
      toast("Invalid Transaction ID. Please enter the 12-digit UTR number provided by your UPI app.");
      return;
    }
    
    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/api/user/upgrade-request`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          requested_tier: selectedTier,
          billing_cycle: billingCycle,
          transaction_id: transactionId
        })
      });

      const data = await safeJsonParse(response);
      if (response.status === 401 || response.status === 403 || data?.error === 'Invalid token.' || data?.error === 'Access denied.') {
        window.location.href = '/login';
        return;
      }
      if (response.ok && !data.error) {
        setIsSuccess(true);
      } else {
        toast(data.error || "Submission failed.");
      }
    } catch (err) {
      toast("Network Error. Please try again or contact support.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const openWhatsApp = () => {
    const text = `Hi Admin, I have paid ${currentPrice} for MarketBeacon ${currentTier.name} (${billingCycle}). My Email: ${userEmail}. Transaction ID: ${transactionId || 'Pending Verification'}`;
    window.open(waLink(text), '_blank');
  };
  
  const upiId = "diwakarsingh01.tech@okaxis";
  
  const handleCopyUPI = () => {
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  
  const amountVal = currentPrice.replace('₹', '');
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
      if (!loaded || !window.Razorpay) throw new Error('Secure checkout could not load. Check your connection and try again.');
      const orderRes = await fetch(`${API_URL}/api/payments/razorpay/order`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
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
        prefill: { name: order.customer?.name || user?.name || '', email: order.customer?.email || userEmail || '' },
        theme: { color: '#00d09c' },
        retry: { enabled: true, max_count: 2 },
        modal: { ondismiss: () => setCheckoutLoading(false), confirm_close: true },
        handler: async (payment: any) => {
          try {
            const verifyRes = await fetch(`${API_URL}/api/payments/razorpay/verify`, {
              method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(payment),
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
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-6 bg-slate-900/60 backdrop-blur-md animate-in fade-in duration-300 overscroll-contain" tabIndex={-1} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      {isSuccess && <Confetti />}
      {/* Modal Main container */}
      <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] w-full max-w-5xl rounded-[2rem] md:rounded-[3rem] shadow-2xl flex flex-col md:flex-row animate-in zoom-in-95 duration-500 overflow-hidden max-h-[95dvh] md:max-h-[90vh]">
        
        {/* Left: Content/Marketing — hidden on mobile to prioritise CTA */}
        <div className={`hidden md:flex md:w-5/12 p-8 md:p-12 text-white flex-col justify-between relative overflow-hidden ${currentTier.color} transition-colors duration-500 shrink-0`}>
          <div className="absolute top-0 right-0 w-64 h-64 bg-white/10 blur-[100px] -mr-32 -mt-32" />
          
          <div className="space-y-6 relative z-10">
            <div className="h-14 w-14 bg-white/20 rounded-2xl flex items-center justify-center backdrop-blur-lg">
              {selectedTier === 'alpha' ? <ShieldCheck className="h-8 w-8" /> : <Zap className="h-8 w-8" />}
            </div>
            
            <div>
              <h2 className="text-2xl md:text-3xl font-black tracking-tight uppercase italic">{currentTier.name}</h2>
              <p className="text-white/60 text-xs md:text-xs font-bold uppercase tracking-[0.2em] mt-2">Institutional Research License</p>
            </div>

            <div className="space-y-3 md:space-y-4 pt-4 border-t border-white/10">
              {currentTier.features.map(f => (
                  <div key={f} className="flex items-center space-x-3">
                    <Check className="h-3 w-3 md:h-3.5 md:w-3.5 text-emerald-400" />
                    <span className="text-xs md:text-xs font-bold text-white/90">{f}</span>
                  </div>
              ))}
            </div>
          </div>

          <div className="relative z-10 pt-8 pb-4 md:pb-0">
            <div className="flex items-baseline space-x-2">
              <span className="text-4xl md:text-6xl font-black tracking-tighter">{currentPrice}</span>
              <span className="text-white/40 font-bold text-xs md:text-sm">/{billingCycle === 'monthly' ? 'cycle' : 'yr'}</span>
            </div>
            <p className="text-xs md:text-caption text-white/40 uppercase tracking-wider mt-2 italic">Calendar Month Billing Cycle Active</p>
          </div>
        </div>

        {/* Right: Interaction */}
        <div className="md:w-7/12 p-6 md:p-12 bg-[var(--bg-secondary)] flex flex-col overflow-y-auto">
          {/* Mobile-only top bar: plan summary + close */}
          <div className={`flex md:hidden items-center justify-between rounded-2xl p-4 mb-5 text-white ${currentTier.color}`}>
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-white/70">Selected Plan</p>
              <p className="text-base font-black uppercase italic">{currentTier.name} · {currentPrice}/{billingCycle === 'monthly' ? 'mo' : 'yr'}</p>
            </div>
            <button onClick={onClose} className="p-2 bg-white/10 hover:bg-white/20 rounded-xl transition-colors">
              <X className="h-5 w-5 text-white" />
            </button>
          </div>
          {/* Desktop close button */}
          <div className="hidden md:flex justify-end mb-4 md:mb-6">
            <button onClick={onClose} className="p-2 hover:bg-[var(--bg-tertiary)] rounded-full transition-colors text-[var(--text-muted)]">
              <X className="h-5 w-5 md:h-6 md:w-6 text-[var(--text-muted)]" />
            </button>
          </div>

          {isSuccess ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center space-y-6 py-8 animate-in slide-in-from-bottom duration-500">
               <div className="h-16 w-16 md:h-20 md:w-20 bg-emerald-500/10 text-emerald-400 rounded-full flex items-center justify-center">
                  <Check className="h-8 w-8 md:h-10 md:w-10" />
               </div>
               <div className="space-y-2">
                   <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)] uppercase italic">Submission Logged</h3>
                   <p className="text-[13px] md:text-sm text-[var(--text-muted)] font-medium leading-relaxed max-w-sm px-4">
                     Institutional audit is in progress. Your {currentTier.name} access will be activated within 15 minutes of transaction verification.
                  </p>
               </div>
               <button 
                 onClick={onClose}
                  className="w-full md:w-auto px-12 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-2xl text-caption shadow-lg shadow-blue-500/20"
               >
                 Return to Terminal
               </button>
            </div>
          ) : step === 'plan' ? (
            <div className="flex-1 flex flex-col justify-center space-y-6 md:space-y-10 animate-in fade-in slide-in-from-right duration-500 pb-6 md:pb-0">
               <div className="space-y-2 text-center md:text-left">
                   <span className="text-xs md:text-xs font-bold text-blue-600 uppercase tracking-[0.3em]">Step 1: Deployment Config</span>
                   <h3 className="text-2xl md:text-4xl font-bold text-[var(--text-primary)] uppercase italic leading-none">Upgrade Your Edge</h3>
               </div>

               {/* Billing Cycle Toggle */}
               <div className="flex justify-center md:justify-start">
                  <div className="flex bg-[var(--bg-primary)] p-1 rounded-2xl border border-[var(--border-primary)] w-fit relative">
                     <button 
                       onClick={() => setBillingCycle('monthly')}
                        className={`px-4 md:px-6 py-2 md:py-2.5 rounded-xl text-xs md:text-caption transition-all z-10 ${billingCycle === 'monthly' ? 'text-white' : 'text-[var(--text-muted)]'}`}
                      >
                         Monthly
                      </button>
                      <button 
                        onClick={() => setBillingCycle('yearly')}
                        className={`px-4 md:px-6 py-2 md:py-2.5 rounded-xl text-xs md:text-caption transition-all z-10 ${billingCycle === 'yearly' ? 'text-white' : 'text-[var(--text-muted)]'}`}
                     >
                        Yearly (-33%)
                     </button>
                     <div 
                         className={`absolute top-1 bottom-1 w-[calc(50%-4px)] bg-blue-600 rounded-xl shadow-sm transition-transform duration-300 ${billingCycle === 'yearly' ? 'translate-x-[calc(100%+0px)]' : 'translate-x-0'}`}
                     />
                  </div>
               </div>

               <div className="grid grid-cols-1 gap-3 md:gap-4">
                  {Object.entries(tiers).map(([id, t]) => {
                     const tierWeights: Record<string, number> = {
                       free: 0,
                       pro: 1,
                       alpha: 2
                     };
                     const userWeight = tierWeights[userTier] || 0;
                     const targetWeight = tierWeights[id] || 0;
                     const isOptionDisabled = userWeight >= targetWeight;

                     return (
                       <button 
                         key={id}
                         disabled={isOptionDisabled}
                         onClick={() => setSelectedTier(id as 'pro' | 'alpha')}
                         className={`w-full p-4 md:p-6 rounded-[1.5rem] md:rounded-[2rem] border-2 text-left transition-all flex items-center justify-between ${
                           selectedTier === id 
                             ? 'border-blue-600 bg-blue-500/10' 
                             : 'border-[var(--border-primary)] hover:border-[var(--border-secondary)]'
                         } ${isOptionDisabled ? 'opacity-40 cursor-not-allowed pointer-events-none' : ''}`}
                       >
                         <div className="space-y-1">
                            <span className="text-xs md:text-xs font-bold text-[var(--text-primary)] uppercase tracking-tight">
                              {t.name} {isOptionDisabled && '(Owned)'}
                            </span>
                            <p className="text-xs md:text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
                              {isOptionDisabled ? 'Active or higher plan already owned' : (id === 'pro' ? 'Structural Patterns' : 'Full Institutional Access')}
                            </p>
                         </div>
                         <div className="text-right">
                            <span className="text-lg md:text-xl font-bold text-[var(--text-primary)] block">{billingCycle === 'monthly' ? t.monthly : t.yearly}</span>
                            <span className="text-xs md:text-caption text-[var(--text-muted)] uppercase">{billingCycle}</span>
                         </div>
                       </button>
                     );
                  })}
               </div>

                {/* Voucher Section */}
                  <div className="border-t border-[var(--border-primary)] pt-5 mt-2 space-y-3">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div className="text-left">
                        <span className="text-caption text-[var(--text-muted)] uppercase tracking-wider block">Have a Trial Voucher?</span>
                        <span className="text-xs text-[var(--text-tertiary)] uppercase tracking-wider block mt-0.5">Claim instant 7-day trial access</span>
                      </div>
                      <button 
                        type="button"
                        onClick={() => handleRedeemVoucher('ALPHA7')}
                        disabled={redeeming}
                        className="w-full sm:w-auto px-3.5 py-2 bg-indigo-500/10 border border-indigo-500/30 hover:bg-indigo-500/20 text-indigo-400 rounded-xl text-caption transition-all active:scale-95 text-center shrink-0"
                      >
                        {redeeming ? '...' : 'Claim ALPHA7 Trial'}
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <input 
                        type="text" 
                        placeholder="ENTER VOUCHER CODE"
                        value={voucherCode}
                        onChange={(e) => { setVoucherCode(e.target.value.toUpperCase()); setVoucherError(null); }}
                        className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-xl px-3.5 py-2.5 text-caption outline-none flex-1 focus:border-blue-600 transition-all placeholder:text-[var(--text-muted)]"
                      />
                      <button 
                        type="button"
                        onClick={() => handleRedeemVoucher()}
                        disabled={redeeming || !voucherCode.trim()}
                        className="px-5 py-2.5 bg-blue-600 text-[var(--text-primary)] rounded-xl text-caption hover:bg-blue-500 transition-all disabled:opacity-40"
                      >
                        {redeeming ? '...' : 'Apply'}
                      </button>
                    </div>
                    {voucherError && (
                      <p className="text-caption text-rose-500 text-left pl-1">{voucherError}</p>
                    )}
                  </div>

                {paymentError && <div className="rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-bold text-rose-400">{paymentError}</div>}
                <button 
                  onClick={handleRazorpayCheckout}
                  disabled={checkoutLoading}
                 className="w-full py-4 md:py-5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-2xl md:rounded-3xl text-xs font-bold uppercase tracking-[0.2em] flex items-center justify-center space-x-3 hover:scale-[1.02] active:scale-95 transition-all shadow-lg shadow-blue-500/20"
               >
                 <span>{checkoutLoading ? 'Opening secure checkout…' : `Pay ${currentPrice} securely`}</span>
                 <ChevronRight className="h-4 w-4" />
               </button>
               <button type="button" onClick={() => setStep('payment')} className="w-full text-center text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)]">
                 Razorpay unavailable? Use manual UPI verification
               </button>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-center space-y-6 md:space-y-8 animate-in fade-in slide-in-from-right duration-500 pb-8 md:pb-0">
               <div className="flex items-center justify-between">
                  <div className="space-y-1">
                      <span className="text-xs md:text-xs font-bold text-blue-600 uppercase tracking-[0.3em]">Step 2: Transfer Confirmation</span>
                      <h3 className="text-xl md:text-2xl font-bold text-[var(--text-primary)] uppercase italic">Scan & Pay via UPI</h3>
                  </div>
                  <button onClick={() => setStep('plan')} className="text-xs md:text-xs font-bold text-[var(--text-muted)] uppercase hover:text-[var(--text-primary)]">Change Plan</button>
               </div>

                <div className="flex flex-col md:flex-row items-center gap-6 md:gap-8 p-6 md:p-8 bg-[var(--bg-primary)] rounded-[2rem] border border-[var(--border-primary)]">
                     <div className="w-40 h-40 md:w-44 md:h-44 bg-[var(--bg-secondary)] p-3 rounded-2xl flex items-center justify-center border border-[var(--border-primary)] relative group shrink-0">
                     <img src="/qr-code.png" className="w-full h-full object-contain" alt="Payment QR" loading="lazy" decoding="async" />
                     <div className="absolute inset-0 bg-[var(--bg-secondary)]/60 backdrop-blur-[2px] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity rounded-2xl">
                        <span className="text-xs font-bold text-[var(--text-primary)] uppercase text-center px-4">Scan QR to Pay</span>
                     </div>
                  </div>
                  <div className="space-y-4 flex-1 text-center md:text-left w-full">
                     <div className="space-y-1">
                        <span className="text-xs md:text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider block">Fixed Plan Amount ({billingCycle})</span>
                        <div className="bg-[var(--bg-secondary)] px-5 py-3 rounded-2xl border border-[var(--border-primary)] w-fit mx-auto md:mx-0">
                           <p className="text-3xl md:text-4xl font-bold text-blue-600 tracking-tighter">{currentPrice}</p>
                        </div>
                     </div>

                     <div className="space-y-1.5">
                       <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider block">Or transfer to UPI ID</span>
                       <div className="flex items-center justify-between bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-xl p-2.5 max-w-sm mx-auto md:mx-0">
                         <span className="text-xs font-mono font-bold text-[var(--text-primary)] select-all tracking-tight">{upiId}</span>
                         <button 
                           type="button" 
                           onClick={handleCopyUPI} 
                            className={`p-1.5 rounded-lg transition-all ${copied ? 'bg-emerald-500/10 text-emerald-400' : 'bg-[var(--bg-tertiary)] text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)] hover:text-[var(--text-primary)]'}`}
                         >
                           {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                         </button>
                       </div>
                     </div>

                     <a 
                       href={upiLink} 
                       className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-500/10 text-blue-400 border border-blue-500/30 rounded-xl text-caption hover:bg-blue-500/20 transition-all active:scale-95"
                     >
                       <Smartphone className="h-3.5 w-3.5" />
                       <span>Pay via UPI App</span>
                       <ExternalLink className="h-2.5 w-2.5" />
                     </a>
                  </div>
               </div>

               <form onSubmit={handleSubmitTransaction} className="space-y-4">
                  <div className="space-y-1">
                     <div className="flex justify-between items-center pl-1">
                       <label className="text-xs md:text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider block">Transaction UTR (12 Digits)</label>
                       {transactionId && (
                          <span className={`text-caption ${/^\d{12}$/.test(transactionId) ? 'text-emerald-500' : 'text-rose-500'}`}>
                           {/^\d{12}$/.test(transactionId) ? '✓ UTR format valid' : `${transactionId.length} / 12 Digits`}
                         </span>
                       )}
                     </div>
                     <div className="relative">
                        <input 
                           type="text" 
                           placeholder="Enter 12-digit UTR Number"
                           required
                           maxLength={12}
                           value={transactionId}
                           onChange={(e) => setTransactionId(e.target.value.replace(/\D/g, ''))}
                            className={`w-full bg-[var(--bg-primary)] border-2 rounded-2xl pl-5 pr-4 py-3.5 text-xs font-bold tracking-wider outline-none transition-all ${
                              transactionId 
                                ? /^\d{12}$/.test(transactionId)
                                  ? 'border-emerald-500 focus:bg-[var(--bg-secondary)] focus:border-emerald-600'
                                  : 'border-rose-400 focus:bg-[var(--bg-secondary)] focus:border-rose-500'
                                : 'border-[var(--border-primary)] focus:border-blue-600 focus:bg-[var(--bg-secondary)]'
                            }`}
                        />
                     </div>
                     <p className="text-xs font-medium text-[var(--text-muted)] pl-1 leading-relaxed uppercase">
                       Find the 12-digit UTR/Ref number in your payment receipt. Access starts after an administrator verifies the payment.
                     </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4 pt-2">
                     <button 
                        type="submit"
                        disabled={isSubmitting || !/^\d{12}$/.test(transactionId)}
                        className="py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-2xl text-caption flex items-center justify-center space-x-2 disabled:opacity-40 transition-all hover:scale-[1.02] shadow-lg shadow-blue-500/20 active:scale-95"
                     >
                        <Send className="h-4 w-4" />
                        <span>{isSubmitting ? 'Verifying...' : 'Submit Proof'}</span>
                     </button>
                     <button 
                        type="button"
                        onClick={openWhatsApp}
                        className="py-4 bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 text-white rounded-2xl text-caption flex items-center justify-center space-x-2 transition-all hover:scale-[1.02] shadow-lg shadow-emerald-500/20 active:scale-95"
                     >
                        <MessageSquare className="h-4 w-4" />
                        <span>Send WhatsApp</span>
                     </button>
                  </div>
               </form>

               <div className="rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-primary)] p-4 text-xs leading-5 text-[var(--text-muted)]">
                 Manual UPI requests remain pending until the payment reference is checked. Razorpay payments activate automatically only after server verification.
               </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default UpgradeModal;
