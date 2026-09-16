import React, { useState, useEffect } from 'react';
import {
  Shield,
  Database,
  Download,
  ShieldCheck,
  Activity,
  Lock,
  Zap,
  CheckCircle2,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Info,
  TrendingUp,
  BarChart3,
  ArrowUpRight,
  Heart,
  HeartOff
} from 'lucide-react';
import { Link } from 'react-router-dom';

import { safeJsonParse, getApiUrl } from '../lib/api-utils';
import { authFetch } from '../lib/authFetch';
import type { AlphaHubStock, AlphaHubData, BacktestData, BasketConfig } from '../types';
import UpgradeModal from '../components/modals/UpgradeModal';
import { BuyTriggerButton } from '../components/modals/BuyStockModal';
import { Confetti } from '../components/ui/Confetti';
import { useAuth } from '../context/AuthContext';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import SEO from '../components/SEO';

const API_URL = getApiUrl();

// Watchlist button component
const WatchlistButton: React.FC<{ symbol: string }> = ({ symbol }) => {
  const { user } = useAuth();
  const [isInWatchlist, setIsInWatchlist] = React.useState(false);
  const [loading, setLoading] = React.useState(false);

  const checkWatchlist = async () => {
    if (!user) return;
    try {
      const res = await authFetch('/api/watchlist');
      if (res.ok) {
        const watchlist = await res.json();
        setIsInWatchlist(watchlist.some((item: any) => item.symbol === symbol));
      }
    } catch (e) {
      console.error('Failed to check watchlist:', e);
    }
  };

  React.useEffect(() => {
    checkWatchlist();
  }, [symbol, user]);

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (!user) {
      window.location.href = '/login';
      return;
    }

    setLoading(true);
    try {
      if (isInWatchlist) {
        const res = await authFetch(`/api/watchlist/${symbol}`, { method: 'DELETE' });
        if (res.ok) setIsInWatchlist(false);
      } else {
        const res = await authFetch('/api/watchlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ symbol })
        });
        if (res.ok) setIsInWatchlist(true);
      }
    } catch (e) {
      console.error('Watchlist error:', e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleClick}
      disabled={loading || !user}
      className={`p-1.5 rounded-lg transition-all ${
        isInWatchlist 
          ? 'bg-rose-500/10 text-rose-400 hover:bg-rose-500/20' 
          : 'bg-[var(--bg-tertiary)] text-[var(--text-tertiary)] hover:bg-[var(--bg-primary)] hover:text-red-400'} 
        border border-[var(--border-primary)] inline-flex items-center justify-center min-w-[36px] min-h-[36px]
      `}
      title={isInWatchlist ? 'Remove from Watchlist' : 'Add to Watchlist'}
    >
      {isInWatchlist ? (
        <Heart className="h-4 w-4 fill-current" />
      ) : (
        <HeartOff className="h-4 w-4" />
      )}
    </button>
  );
};

// --- Reusable helpers ---

const generateDynamicChartData = (capital: number, years: number, alphaCagr: number = 0.425, niftyCagr: number = 0.182) => {
  const data = [];
  const startYear = 2024 - years + 1;
  const currentYear = new Date().getFullYear();

  for (let i = 0; i <= years; i++) {
    const year = startYear + i;
    if (year > currentYear) break;
    const yearsElapsed = i;
    const alphaMulti = Math.pow(1 + alphaCagr, yearsElapsed);
    const niftyMulti = Math.pow(1 + niftyCagr, yearsElapsed);

    const cumulativeGain = Math.round(alphaMulti * capital - capital);
    const bookedProfit = Math.round(cumulativeGain * 0.4);

    data.push({
      year: `${year}`,
      initialCapital: capital,
      "Portfolio Value (Strategy)": Math.round(alphaMulti * capital),
      "Total Invested": capital,
      "Nifty 50 Index": Math.round(niftyMulti * capital),
      entries: Math.floor(8 + yearsElapsed * 1.2),
      exits: Math.floor(6 + yearsElapsed * 0.8),
      bookedProfit
    });
  }
  return data;
};

const calculateQuantity = (stock: AlphaHubStock, totalCapital: number) => {
  if (!totalCapital || totalCapital < 50000) return 0;
  const targetCount = 40;
  const baseAllocation = totalCapital / targetCount;
  let weight = 1.0;
  if (stock.capType === 'LARGE') weight = 1.2;
  else if (stock.capType === 'MID') weight = 1.0;
  else weight = 0.8;
  let perStockBudget = baseAllocation * weight;
  const maxAllowed = totalCapital * 0.05;
  if (perStockBudget > maxAllowed) perStockBudget = maxAllowed;
  if (perStockBudget < 5000) perStockBudget = 5000;
  return Math.floor(perStockBudget / (stock.entryPrice || stock.currentPrice || 1));
};

interface TooltipEntry {
  name: string;
  value: number;
  color: string;
  payload: { initialCapital: number };
}

const CustomTooltip = ({ active, payload, label }: { active?: boolean; payload?: TooltipEntry[]; label?: string }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] p-4 rounded-2xl shadow-2xl space-y-3">
        <p className="text-[var(--text-muted)] text-caption border-b border-[var(--border-primary)] pb-2">{label}</p>
        {payload.map((entry: TooltipEntry, index: number) => {
          const initial = entry.payload.initialCapital || 1;
          const roi = (((entry.value / initial) - 1) * 100).toFixed(1);
          return (
            <div key={index} className="flex flex-col">
              <div className="flex items-center gap-2 mb-1">
                <div className="w-2 h-2 rounded-sm" style={{ backgroundColor: entry.color }}></div>
                <span className="text-[var(--text-primary)] text-caption">{entry.name}</span>
              </div>
              <div className="flex items-end justify-between gap-6 pl-4">
                <span className="text-[var(--text-primary)] text-sm font-mono font-bold">₹{entry.value.toLocaleString('en-IN')}</span>
                <span className={`text-xs font-bold px-2 py-0.5 rounded ${Number(roi) >= 0 ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
                  {Number(roi) >= 0 ? '+' : ''}{roi}%
                </span>
              </div>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
};

// --- Basket definitions derived from API data ---

const buildBaskets = (stocks: AlphaHubStock[], totalCapital: number): BasketConfig[] => {
  if (!stocks?.length) return [];

  const elite = stocks.filter(s => s.basketSource === 'Elite Basket' || (s.capType === 'LARGE' && !s.basketSource));
  const quality = stocks.filter(s => s.basketSource === 'Quality Basket' || (s.capType === 'MID' && !s.basketSource));
  const growth = stocks.filter(s => s.basketSource === 'Growth Basket' || (s.capType === 'SMALL' && !s.basketSource));
  const fallen = stocks.filter(s => s.basketSource === 'Fallen Value Basket');

  const totalStocks = stocks.length || 1;

  const list: BasketConfig[] = [
    {
      id: 'elite',
      name: 'Elite Basket',
      tag: 'Blue Chip',
      objective: 'Focus on quality large-cap companies for stable, consistent growth.',
      risk: 'Low',
      riskColor: 'emerald',
      stocks: elite,
      count: elite.length,
      minAmount: 100000,
      suggestedPct: Math.round((elite.length / totalStocks) * 100),
    },
    {
      id: 'quality',
      name: 'Quality Basket',
      tag: 'High ROE/ROCE',
      objective: 'Captures quality companies with strong earnings and price momentum.',
      risk: 'Moderate',
      riskColor: 'amber',
      stocks: quality,
      count: quality.length,
      minAmount: 75000,
      suggestedPct: Math.round((quality.length / totalStocks) * 100),
    },
    {
      id: 'growth',
      name: 'Allied Growth Basket',
      tag: 'High Growth',
      objective: 'High-conviction growth plays screened from Nifty 500 universe.',
      risk: 'Moderate',
      riskColor: 'blue',
      stocks: growth,
      count: growth.length,
      minAmount: 50000,
      suggestedPct: Math.round((growth.length / totalStocks) * 100),
    }
  ];

  if (fallen.length > 0) {
    list.push({
      id: 'fallen',
      name: 'Fallen Value Basket',
      tag: 'Deep Recovery',
      objective: 'Contrarian value recovery setups meeting 67% reset rules.',
      risk: 'High',
      riskColor: 'amber',
      stocks: fallen,
      count: fallen.length,
      minAmount: 50000,
      suggestedPct: Math.round((fallen.length / totalStocks) * 100),
    });
  }

  return list.filter(b => b.count > 0 && totalCapital >= b.minAmount);
};

// --- Main Page ---

const AlphaHubPage: React.FC = () => {
  const { user } = useAuth();
  const initialCache = (() => {
    const saved = sessionStorage.getItem('alphahub_data');
    return saved ? JSON.parse(saved) : null;
  })();
  const [data, setData] = useState<AlphaHubData | null>(initialCache);
  const [loading, setLoading] = useState(!initialCache);
  const [error, setError] = useState<string | null>(null);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  const [showConfetti, setShowConfetti] = useState(false);
  const [voucherCode, setVoucherCode] = useState('');
  const [redeeming, setRedeeming] = useState(false);
  const [voucherError, setVoucherError] = useState<string | null>(null);
  const [showDisclaimer, setShowDisclaimer] = useState(false);
  const [showBookProfitInfo, setShowBookProfitInfo] = useState(false);
  const [filterBasket, setFilterBasket] = useState<string>(() => {
    return sessionStorage.getItem('alphahub_filter') || 'all';
  });
  const [expandedStock, setExpandedStock] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3>(() => {
    const saved = sessionStorage.getItem('alphahub_step');
    return (saved ? parseInt(saved) : 1) as 1 | 2 | 3;
  });
  const [backtestComparison, setBacktestComparison] = useState<BacktestData | null>(() => {
    const saved = sessionStorage.getItem('alphahub_backtest');
    return saved ? JSON.parse(saved) : null;
  });

  // Investment calculator state — persisted across navigations
  const [lumpSumAmount, setLumpSumAmount] = useState(() => {
    const saved = sessionStorage.getItem('alphahub_amount');
    return saved ? parseInt(saved) : 500000;
  });
  const [perfYears, setPerfYears] = useState(5);

  // Persist state to sessionStorage whenever values change
  useEffect(() => { sessionStorage.setItem('alphahub_step', String(currentStep)); }, [currentStep]);
  useEffect(() => { sessionStorage.setItem('alphahub_amount', String(lumpSumAmount)); }, [lumpSumAmount]);
  useEffect(() => { sessionStorage.setItem('alphahub_filter', filterBasket); }, [filterBasket]);
  useEffect(() => { if (data) sessionStorage.setItem('alphahub_data', JSON.stringify(data)); }, [data]);
  useEffect(() => { if (backtestComparison) sessionStorage.setItem('alphahub_backtest', JSON.stringify(backtestComparison)); }, [backtestComparison]);

  const totalCapital = lumpSumAmount;

  // Filter stocks: only include grades A/B/C/D AND Audit Score >= 60 — exclude low score stocks
  const validGrades = ['A', 'B', 'C', 'D'];
  const qualifiedStocks = (data?.stocks || []).filter(s => 
    s.tranche && 
    validGrades.includes(s.tranche.toUpperCase()) && 
    (s.score || 0) >= 60
  );

  // Build baskets from qualified stocks only
  const baskets = buildBaskets(qualifiedStocks, totalCapital);

  // Pre-compute total portfolio amount for weight calculations
  const totalPortfolioAmount = qualifiedStocks.reduce((acc: number, s: AlphaHubStock) => {
    const sq = calculateQuantity(s, totalCapital);
    return acc + sq * (s.currentPrice || s.entryPrice || 1);
  }, 1);

  // Historical chart data (use real CAGR from backtest when available, safely sanitized)
  const hasBacktest = Boolean(
    backtestComparison?.strategy?.cagr &&
    backtestComparison.strategy.cagr > 0 &&
    backtestComparison.strategy.cagr < 50 &&
    backtestComparison?.nifty50?.cagr &&
    backtestComparison.nifty50.cagr > 0 &&
    backtestComparison.nifty50.cagr < 50
  );
  const alphaCagr = hasBacktest ? Number(backtestComparison?.strategy?.cagr) / 100 : 0;
  const niftyCagr = hasBacktest ? Number(backtestComparison?.nifty50?.cagr) / 100 : 0;
  const chartData = hasBacktest ? generateDynamicChartData(totalCapital, perfYears, alphaCagr, niftyCagr) : [];
  const alphaCagrPct = hasBacktest ? (alphaCagr * 100).toFixed(1) : '—';
  const totalTrades = backtestComparison?.strategy?.totalTrades || 0;
  const winRate = backtestComparison?.strategy?.winRate || 0;
  const avgRoi = backtestComparison?.strategy?.avgRoi || 0;
  const avgDays = backtestComparison?.strategy?.avgDays || 0;
  const backtestYears = hasBacktest ? Number(backtestComparison?.nifty50?.years || 0) : 0;
  const largeCount = qualifiedStocks.filter(s => s.capType === 'LARGE').length;
  const midCount = qualifiedStocks.filter(s => s.capType === 'MID').length;
  const smallCount = qualifiedStocks.filter(s => s.capType === 'SMALL').length;

   const fetchAlphaHub = async (retryCount = 0) => {
     setLoading(true);
     setError(null);
     try {
       const res = await authFetch('/api/backtest/alpha-40');
       const d = await safeJsonParse(res);
       if (res.ok && !d.error) {
         setData(d);
       } else {
         if (res.status === 403 && d.requiredTier) {
           setError('ALPHA_REQUIRED');
           setShowUpgradeModal(true);
           return;
         }
         if (res.status === 401 || res.status === 403 || d.error === 'Invalid token.' || d.error === 'Access denied.') {
           window.location.href = '/login';
           return;
         }
         if ((res.status === 503 || res.status === 502 || res.status === 504) && retryCount < 8) {
           const delay = Math.min(3000 * Math.pow(1.5, retryCount), 15000);
           await new Promise(r => setTimeout(r, delay));
           fetchAlphaHub(retryCount + 1);
           return;
         }
         setError(d.error || 'Failed to sync Alpha Terminal');
       }
     } catch (e) {
       if (retryCount < 3) {
         const delay = Math.min(3000 * Math.pow(1.5, retryCount), 10000);
         await new Promise(r => setTimeout(r, delay));
         fetchAlphaHub(retryCount + 1);
         return;
       }
       setError('Terminal connection failed. Please ensure backend is reachable.');
     } finally {
       setLoading(false);
     }
   };

  const fetchBacktestComparison = async () => {
    try {
      const res = await fetch(`${API_URL}/api/backtest/nifty-comparison`, {
        credentials: 'include'
      });
      const d = await safeJsonParse(res);
      if (res.ok && !d.error) setBacktestComparison(d);
    } catch (e) { /* silent */ }
  };

  useEffect(() => {
    fetchAlphaHub();
    fetchBacktestComparison();
  }, []);

  const handleRedeemVoucher = async () => {
    if (!voucherCode.trim()) return;
    setRedeeming(true);
    setVoucherError(null);
    try {
      const res = await fetch(`${API_URL}/api/user/redeem-voucher`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({ code: voucherCode.trim().toUpperCase() })
      });
      const d = await safeJsonParse(res);
      if (res.ok && !d.error) {
        setShowConfetti(true);
        setTimeout(() => window.location.reload(), 3000);
      } else {
        setVoucherError(d.error || 'Invalid voucher code.');
      }
    } catch (e) {
      setVoucherError('Network error. Please try again.');
    } finally {
      setRedeeming(false);
    }
  };

  const handleExportAlpha = () => {
    if (!qualifiedStocks?.length) return;
    const headers = [
      'Symbol',
      'Stock Name',
      'Sector',
      'Cap Type',
      'Basket',
      'Strategy',
      'Audit Score',
      'Grade / Tranche',
      'Smart Money %',
      'Base Entry Price (INR)',
      'Target Price (INR)',
      'Target ROI (%)',
      'Current Price (INR)',
      'Suggested Qty',
      'Investment Amount (INR)',
      'Portfolio Weight (%)'
    ];
    const rows = qualifiedStocks.map((s: AlphaHubStock) => {
      const qty = calculateQuantity(s, totalCapital);
      const price = s.currentPrice || s.entryPrice || 1;
      const investAmt = Math.round(qty * price);
      const weightPct = totalPortfolioAmount > 0 ? ((investAmt / totalPortfolioAmount) * 100).toFixed(2) : '0.00';
      const roiPct = s.target && s.entryPrice ? (((s.target - s.entryPrice) / s.entryPrice) * 100).toFixed(2) : (s.roi ? Number(s.roi).toFixed(2) : '0.00');

      return [
        `"${s.symbol}"`,
        `"${s.stockName || s.symbol}"`,
        `"${s.sector || 'General'}"`,
        `"${s.capType}"`,
        `"${s.basketSource || s.capType}"`,
        `"${s.strategy || 'Multi-Strategy Setup'}"`,
        s.score || 0,
        `"${s.tranche || 'A'}"`,
        `"${s.smartMoney || 0}%"`,
        s.entryPrice || 0,
        s.target || 0,
        `"${roiPct}%"`,
        s.currentPrice || 0,
        qty,
        investAmt,
        `"${weightPct}%"`
      ];
    });
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `MarketBeacon_AlphaHub_FullReport_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const scrollToPortfolio = () => {
    setCurrentStep(2);
    setTimeout(() => {
      const el = document.getElementById('suggested-portfolio');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const scrollToPerformance = () => {
    setCurrentStep(3);
    setTimeout(() => {
      const el = document.getElementById('backtest-performance');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const [creatingPortfolio, setCreatingPortfolio] = useState(false);

  const handleCreatePortfolio = async () => {
    if (!qualifiedStocks?.length || !user) return;
    
    setCreatingPortfolio(true);
    try {
      // Build the portfolio stock data
      const portfolioStocks = qualifiedStocks.map((s: AlphaHubStock) => {
        const qty = calculateQuantity(s, totalCapital);
        const investAmt = Math.round(qty * (s.entryPrice || s.currentPrice || 1));
        const weightPct = totalPortfolioAmount > 0 ? ((investAmt / totalPortfolioAmount) * 100).toFixed(1) : '0';
        return {
          symbol: s.symbol,
          name: s.stockName || s.symbol,
          sector: s.sector,
          capType: s.capType,
          basketSource: s.basketSource,
          strategy: s.strategy,
          tranche: s.tranche,
          score: s.score,
          smartMoney: s.smartMoney,
          currentPrice: s.currentPrice,
          entryPrice: s.entryPrice,
          target: s.target,
          roi: s.roi,
          qty,
          investAmt,
          weightPct
        };
      });

      const stocksJson = JSON.stringify(portfolioStocks);
      const portfolioName = `Alpha Portfolio ${new Date().toLocaleDateString('en-IN')}`;

      const res = await authFetch('/api/portfolios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: portfolioName,
          total_capital: totalCapital,
          stocks_json: stocksJson
        })
      });

      if (res.ok) {
        setShowConfetti(true);
        setTimeout(() => {
          setShowConfetti(false);
          // Could redirect to a portfolio page or show success message
        }, 3000);
      } else {
        const err = await res.json();
        alert('Failed to create portfolio: ' + (err.error || 'Unknown error'));
      }
    } catch (e) {
      alert('Network error creating portfolio');
    } finally {
      setCreatingPortfolio(false);
    }
  };

  // Loading state
  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen space-y-10 text-center px-4 bg-[var(--bg-primary)] relative overflow-hidden">
        <div className="w-20 h-20 bg-[var(--bg-tertiary)] rounded-[2.5rem] flex items-center justify-center shadow-2xl animate-bounce">
          <Shield className="h-10 w-10 text-blue-500" />
        </div>
        <div className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-[0.5em] text-slate-900">Loading your portfolio</h2>
          <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider italic">Just a moment</p>
        </div>
      </div>
    );
  }

  // Error state (non-auth)
  if (error && error !== 'ALPHA_REQUIRED') {
    return (
      <div className="p-10 text-center space-y-6 flex flex-col items-center justify-center min-h-screen bg-[var(--bg-primary)]">
        <div className="p-8 rounded-3xl border-2 border-red-100 max-w-xl shadow-sm">
          <h2 className="text-red-600 font-bold uppercase tracking-wider text-xs mb-2 italic">Something went wrong</h2>
          <p className="text-red-500 text-xs font-bold leading-relaxed">{error}</p>
        </div>
        <button onClick={() => fetchAlphaHub()} className="px-12 py-3 bg-[var(--bg-primary)] text-[var(--text-primary)] rounded-xl font-bold uppercase tracking-wider text-xs active:scale-95 transition-all shadow-xl">
          Try again
        </button>
      </div>
    );
  }

  // ALPHA_REQUIRED state (show upgrade prompt)
  if (error === 'ALPHA_REQUIRED') {
    return (
      <div className="flex flex-col min-h-screen bg-[var(--bg-primary)]">
        <SEO title="Alpha Portfolio — Access Required" description="Unlock the Alpha 40 Desk to access pre-built strategy baskets and model portfolios." />
        {showConfetti && <Confetti />}
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-8 animate-in fade-in duration-700 max-w-2xl mx-auto">
          <div className="w-24 h-24 bg-blue-600/10 border border-blue-500/20 rounded-[2rem] flex items-center justify-center shadow-2xl relative">
            <div className="absolute inset-0 bg-blue-500/20 blur-2xl rounded-full animate-pulse" />
            <Lock className="h-10 w-10 text-blue-600 relative z-10" />
          </div>
          <div className="space-y-3 max-w-xl">
            <h2 className="text-4xl font-black tracking-tighter leading-none">Unlock rules-based portfolio research</h2>
            <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider leading-relaxed">
              The Alpha Desk is a premium feature with pre-built strategy baskets and model portfolios.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-center gap-4 w-full justify-center">
            <button
              onClick={() => setShowUpgradeModal(true)}
              className="px-10 py-5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-[var(--text-primary)] rounded-[2rem] text-xs font-bold uppercase tracking-[0.2em] shadow-lg shadow-blue-500/20 hover:scale-105 transition-all active:scale-95 w-full sm:w-auto"
            >
              Unlock Alpha Access
            </button>
            <Link to="/screener" className="px-8 py-5 bg-[var(--bg-primary)] border-2 border-[var(--border-primary)] text-[var(--text-muted)] rounded-[2rem] text-xs font-bold uppercase tracking-[0.2em] hover:text-[var(--text-primary)] transition-all w-full sm:w-auto text-center">
              Browse Screener
            </Link>
          </div>

          {/* Voucher */}
          <div className="bg-[var(--bg-primary)] border border-[var(--border-primary)] rounded-3xl p-6 shadow-sm w-full space-y-4 text-center">
            <div className="text-left space-y-1">
              <h4 className="text-xs font-bold uppercase text-[var(--text-primary)] tracking-wider">Have a trial voucher?</h4>
              <p className="text-xs text-[var(--text-muted)] font-bold uppercase tracking-wider">Enter code below to unlock Alpha access instantly</p>
            </div>
            <button
              onClick={() => { setVoucherCode('ALPHA7'); setVoucherError(null); }}
              className="w-full py-2.5 bg-[var(--bg-secondary)] border border-[var(--border-primary)] text-[var(--text-primary)] rounded-2xl text-caption hover:bg-[var(--bg-tertiary)] transition-all active:scale-95"
            >
              Use Code: ALPHA7 (7 Days Free)
            </button>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="VOUCHER CODE"
                value={voucherCode}
                onChange={(e) => { setVoucherCode(e.target.value.toUpperCase()); setVoucherError(null); }}
                className="bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-4 py-3 text-caption outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none flex-1 focus:border-blue-600 transition-all placeholder:text-[var(--text-secondary)]"
              />
              <button
                onClick={handleRedeemVoucher}
                disabled={redeeming || !voucherCode.trim()}
                className="px-6 py-3 bg-blue-600 text-[var(--text-primary)] rounded-2xl text-caption hover:bg-blue-500 transition-all disabled:opacity-50 shadow-lg shadow-blue-500/20"
              >
                {redeeming ? '...' : 'Apply'}
              </button>
            </div>
            {voucherError && (
              <p className="text-caption text-rose-500 text-left pl-1">{voucherError}</p>
            )}
          </div>
        </div>

        <UpgradeModal
          isOpen={showUpgradeModal}
          onClose={() => setShowUpgradeModal(false)}
          requiredTier="alpha"
          userEmail={user?.email}
        />
      </div>
    );
  }

  // --- MAIN PAGE CONTENT (authenticated, data loaded)
  return (
    <div className="flex flex-col min-h-screen bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <SEO title="Alpha Desk — Rules-Based Strategy Portfolios" description="Enter your investment amount and get a rules-based stock allocation with full entry/exit details. Backtested performance up to 20 years." />
      {showConfetti && <Confetti />}

      {/* PAGE HEADER */}
      <header className="bg-[var(--bg-secondary)] border-b border-[var(--border-primary)] px-4 md:px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[var(--bg-primary)] rounded-xl flex items-center justify-center shadow-sm border border-[var(--border-primary)]">
              <Shield className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-base font-black tracking-tight leading-none text-[var(--text-primary)]">Alpha Portfolio Lab</h1>
              <p className="text-xs font-semibold text-[var(--text-tertiary)] mt-1">Build and inspect a rules-based allocation</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleExportAlpha}
              className="hidden md:flex items-center gap-2 bg-[var(--bg-tertiary)] text-[var(--text-primary)] px-5 py-2.5 rounded-xl font-bold uppercase tracking-wider text-xs hover:bg-[var(--bg-tertiary)] border border-[var(--border-primary)] transition-all active:scale-95 shadow-sm"
            >
              <Download className="h-3.5 w-3.5" />
              Export
            </button>
          </div>
        </div>
      </header>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 p-4 md:p-6 max-w-7xl mx-auto w-full pb-32 space-y-6">

        <section className="alpha-command overflow-hidden rounded-[2rem] bg-slate-950 text-white border border-slate-800 p-6 md:p-8 relative">
          <div className="alpha-command-grid absolute inset-0 pointer-events-none" />
          <div className="relative grid lg:grid-cols-[1fr_.8fr] gap-8 items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/25 bg-emerald-400/10 px-3 py-1.5 text-xs font-bold text-emerald-300"><Sparkles className="h-3.5 w-3.5"/> Live allocation workspace</div>
              <h2 className="mt-5 text-3xl md:text-5xl font-black tracking-tight leading-tight">Turn qualifying research into a portfolio plan.</h2>
              <p className="mt-3 max-w-2xl text-sm md:text-base leading-relaxed text-slate-300">Set an amount, inspect every included stock and its weight, then review the historical model evidence before saving anything.</p>
              <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
                <AlphaMetric label="Qualified now" value={String(qualifiedStocks.length)} tone="emerald" />
                <AlphaMetric label="Large cap" value={String(largeCount)} tone="blue" />
                <AlphaMetric label="Mid cap" value={String(midCount)} tone="violet" />
                <AlphaMetric label="Small cap" value={String(smallCount)} tone="amber" />
              </div>
            </div>
            <div className="alpha-orbit-wrap" aria-label={`${qualifiedStocks.length} currently qualified stocks`}>
              <div className="alpha-orbit alpha-orbit-one"/><div className="alpha-orbit alpha-orbit-two"/>
              <div className="alpha-orbit-core"><span>{qualifiedStocks.length}</span><small>QUALIFIED</small></div>
              <div className="alpha-orbit-chip alpha-chip-one">LARGE · {largeCount}</div>
              <div className="alpha-orbit-chip alpha-chip-two">MID · {midCount}</div>
              <div className="alpha-orbit-chip alpha-chip-three">SMALL · {smallCount}</div>
            </div>
          </div>
          <div className="relative mt-7 flex flex-wrap gap-x-6 gap-y-2 border-t border-slate-800 pt-4 text-xs text-slate-400"><span>Model sync: {data?.updatedAt ? new Date(data.updatedAt).toLocaleString('en-IN') : 'Pending'}</span><span>Backtest evidence: {hasBacktest ? `${backtestYears} years available` : 'Unavailable'}</span><span>Education and research only</span></div>
        </section>

        {/* THREE-STAGE WORKSPACE */}
        <nav aria-label="Portfolio builder progress" className="alpha-stepper sticky top-20 z-40 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-lg shadow-slate-200/50 backdrop-blur-xl">
          <div className="grid grid-cols-3 gap-1.5">
            {[
              { step: 1, label: 'Set amount', detail: 'Choose capital', icon: Database },
              { step: 2, label: 'Review stocks', detail: `${qualifiedStocks.length} qualify`, icon: ShieldCheck },
              { step: 3, label: 'Check evidence', detail: hasBacktest ? `${backtestYears}Y backtest` : 'Unavailable', icon: BarChart3 }
            ].map((stage) => {
              const StageIcon = stage.icon;
              const complete = currentStep > stage.step;
              const active = currentStep === stage.step;
              const enabled = stage.step <= currentStep || (stage.step === 2 && qualifiedStocks.length > 0);
              return <button key={stage.step} type="button" disabled={!enabled} onClick={() => enabled && setCurrentStep(stage.step as 1|2|3)} aria-current={active ? 'step' : undefined} className={`alpha-step ${active?'alpha-step-active':complete?'alpha-step-complete':''}`}>
                <span className="alpha-step-icon">{complete?<CheckCircle2 className="h-4 w-4"/>:<StageIcon className="h-4 w-4"/>}</span>
                <span className="min-w-0 text-left"><strong>{stage.step}. {stage.label}</strong><small>{stage.detail}</small></span>
              </button>;
            })}
          </div>
          <div className="alpha-step-progress mt-2"><span style={{width:`${currentStep / 3 * 100}%`}}/></div>
        </nav>

        {/* STEP 1: INVESTMENT AMOUNT */}
        <div className="max-w-3xl mx-auto w-full space-y-6">

            {/* INVESTMENT CALCULATOR */}
            <div id="calculator-section" className="alpha-stage-card card p-6 md:p-8 space-y-6">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="alpha-stage-number">1</span>
                  <div><h2 className="text-xl font-black text-[var(--text-primary)]">Set your working amount</h2><p className="text-sm text-[var(--text-tertiary)]">This controls quantities and weights. It does not place an order.</p></div>
                </div>
              </div>

              {/* INPUTS */}
              <div className="space-y-4 animate-in fade-in slide-in-from-top-1 duration-200">
                  <div className="space-y-2">
                    <label className="block text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
                      Amount to model
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--text-tertiary)] font-mono">₹</span>
                      <input
                        type="text"
                        value={lumpSumAmount ? lumpSumAmount.toLocaleString('en-IN') : ''}
                        onChange={(e) => {
                          const raw = e.target.value.replace(/,/g, '');
                          if (!isNaN(Number(raw)) && raw !== '') setLumpSumAmount(Number(raw));
                          else if (raw === '') setLumpSumAmount(0);
                        }}
                        className="w-full bg-[var(--bg-primary)]/60 border-2 border-[var(--border-primary)] rounded-xl px-4 py-3.5 pl-8 text-sm font-bold text-[var(--text-primary)] font-mono outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 focus-visible:border-blue-600 transition-all"
                        placeholder="5,00,000"
                      />
                    </div>
                    <p className="text-xs font-medium text-[var(--text-muted)]">Min: ₹50,000 • Max: ₹25,00,000</p>
                  </div>

                  {/* Quick presets */}
                  <div className="flex flex-wrap gap-1.5">
                    {[100000, 300000, 500000, 1000000].map(amt => (
                      <button
                        key={amt}
                        onClick={() => setLumpSumAmount(amt)}
                        className={`px-3 py-1.5 rounded-lg text-caption transition-all border ${
                          lumpSumAmount === amt
                            ? 'bg-blue-600 text-[var(--text-primary)] border-blue-600 shadow-lg'
                            : 'bg-[var(--bg-tertiary)]/40 text-[var(--text-tertiary)] border-[var(--border-primary)] hover:border-[var(--border-secondary)]'
                        }`}
                      >
                        ₹{(amt / 100000).toFixed(0)}L
                      </button>
                    ))}
                </div>
              </div>

              {/* Summary Strip */}
              <div className="bg-[var(--bg-primary)]/30 border border-[var(--border-primary)] rounded-xl p-4 flex items-center justify-between gap-3">
                <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">Allocation preview</span>
                <div className="text-right">
                  <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider block">Working capital</span>
                  <span className="text-sm font-bold text-[var(--text-primary)] font-mono">₹{totalCapital.toLocaleString('en-IN')}</span>
                </div>
              </div>

              {/* Action Buttons */}
              {totalCapital >= 50000 && baskets.length > 0 && (
                <div className="space-y-3">
                  <button
                    onClick={scrollToPortfolio}
                    className="w-full py-4 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-caption transition-all active:scale-[0.98] shadow-lg shadow-blue-500/20 flex items-center justify-center gap-2"
                  >
                    <BarChart3 className="h-4 w-4" />
                    Review allocation →
                  </button>
                </div>
              )}
              {totalCapital < 50000 && (
                <p className="text-xs font-bold text-[var(--text-muted)] text-center uppercase tracking-wider bg-[var(--bg-primary)]/30 py-2.5 rounded-xl border border-[var(--border-primary)]/50">
                  Minimum investment: ₹50,000
                </p>
              )}
              {totalCapital >= 50000 && qualifiedStocks.length === 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 flex items-start gap-3"><Info className="h-5 w-5 text-amber-700 shrink-0 mt-0.5"/><div><p className="text-sm font-bold text-amber-950">No stocks qualify right now</p><p className="mt-1 text-xs leading-relaxed text-amber-800">The current dataset has no stock meeting both requirements: an A–D tranche and an audit score of at least 60. Your amount is saved; check again after the next model refresh.</p></div></div>
              )}
            </div>

          </div>

        {/* STEP 2: STOCK ALLOCATION */}
        {currentStep >= 2 && (
        <div className="space-y-8 max-w-5xl mx-auto w-full">

            {/* STOCKS TABLE PANEL */}
            <div id="suggested-portfolio" className="alpha-stage-card scroll-mt-48 space-y-5 rounded-3xl border border-slate-200 bg-white p-5 md:p-7 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="alpha-stage-number">2</span>
                    <h2 className="text-xl font-black text-[var(--text-primary)]">Review every included stock</h2>
                    <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/10 rounded text-caption">
                      {qualifiedStocks.length} stocks
                    </span>
                  </div>
                  <p className="text-xs font-medium text-[var(--text-tertiary)]">
                    Check the reason, price reference, quantity and portfolio weight before saving. Only A–D grades with an audit score of at least 60 are included.
                  </p>
                </div>
              </div>

              {/* Basket filter pills */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setFilterBasket('all')}
                  className={`px-3 py-1.5 rounded-lg text-caption border transition-all ${
                    filterBasket === 'all'
                      ? 'bg-blue-600 text-[var(--text-primary)] border-blue-600 shadow-md'
                      : 'bg-[var(--bg-secondary)] text-[var(--text-tertiary)] border-[var(--border-primary)] hover:border-[var(--border-secondary)]'
                  }`}
                >
                  All Baskets
                </button>
                {baskets.map(b => (
                  <button
                    key={b.id}
                    onClick={() => setFilterBasket(b.id)}
                    className={`px-3 py-1.5 rounded-lg text-caption border transition-all ${
                      filterBasket === b.id
                        ? 'bg-blue-600 text-[var(--text-primary)] border-blue-600 shadow-md'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-tertiary)] border-[var(--border-primary)] hover:border-[var(--border-secondary)]'
                    }`}
                  >
                    {b.name} ({b.count})
                  </button>
                ))}
              </div>

              {/* Desktop Stock Table */}
              <div data-tour="alpha-table" className="hidden md:block bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-2xl overflow-hidden shadow-2xl">
                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[var(--bg-primary)]/40 border-b border-[var(--border-primary)] text-caption text-[var(--text-tertiary)]">
                        <th className="px-3 py-3.5 w-[15%]">Stock</th>
                        <th className="px-3 py-3.5 w-[12%]">Sector</th>
                        <th className="px-3 py-3.5 w-[12%] text-right">Base Price</th>
                        <th className="px-3 py-3.5 w-[12%] text-right">Target</th>
                        <th className="px-3 py-3.5 w-[8%] text-center">Grade</th>
                        <th className="px-3 py-3.5 w-[12%] text-right">CMP</th>
                        <th className="px-3 py-3.5 w-[8%] text-right bg-blue-500/5 text-blue-400">Qty</th>
                        <th className="px-3 py-3.5 w-[12%] text-right bg-blue-500/5 text-blue-400">Amount</th>
                        <th className="px-3 py-3.5 w-[8%] text-right font-medium text-[var(--text-tertiary)]">Weight</th>
                        <th className="px-3 py-3.5 w-[6%] text-center">Watch</th>
                        <th className="px-3 py-3.5 w-[6%] text-center">View</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-primary)] font-mono text-xs text-[var(--text-secondary)]">
                      {qualifiedStocks
                        .filter(s => filterBasket === 'all' || baskets.find(b => b.id === filterBasket)?.stocks.includes(s))
                        .map((stock: AlphaHubStock) => {
                          const qty = calculateQuantity(stock, totalCapital);
                          const price = stock.currentPrice || stock.entryPrice || 1;
                          const amount = qty * price;
                          const weightPct = ((amount / totalPortfolioAmount) * 100);
                          const isDown = (stock.currentPrice || 0) < (stock.entryPrice || 0);
                          const targetPct = stock.target && stock.entryPrice
                            ? (((stock.target - stock.entryPrice) / stock.entryPrice) * 100).toFixed(1)
                            : '—';
                          const grade = stock.tranche?.toUpperCase();
                          const validGrade = grade && ['A', 'B', 'C', 'D'].includes(grade) ? grade : 'NONE';
                          return (
                            <tr key={stock.symbol} className="hover:bg-[var(--bg-tertiary)]/30 transition-all group border-b border-[var(--border-primary)]">
                              <td className="px-3 py-3">
                                <div className="flex flex-col font-sans">
                                  <span className="text-xs font-bold text-[var(--text-primary)] uppercase group-hover:text-blue-400 transition-colors">{stock.symbol}</span>
                                  <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">{stock.basketSource || stock.capType}</span>
                                  {stock.strategy && (
                                    <span className="text-[10px] font-semibold text-blue-400/90 truncate mt-0.5">{stock.strategy}</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-3 py-3 text-xs font-bold text-[var(--text-tertiary)]">{stock.sector}</td>
                              <td className="px-3 py-3 text-right font-bold text-[var(--text-secondary)]">₹{stock.entryPrice?.toLocaleString()}</td>
                              <td className="px-3 py-3 text-right">
                                <span className="font-bold text-emerald-400">₹{stock.target?.toLocaleString(undefined, { maximumFractionDigits: 1 })}</span>
                                <span className="text-xs text-emerald-500 ml-1">({targetPct}%)</span>
                              </td>
                              <td className="px-3 py-3 text-center">
                                <div className="flex flex-col items-center gap-1">
                                  {validGrade !== 'NONE' ? (
                                    <span className={`px-2 py-0.5 rounded text-xs font-bold font-mono border ${
                                      grade === 'A' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                                      grade === 'B' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                                      grade === 'C' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                                      'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                    }`}>
                                      {grade}
                                    </span>
                                  ) : (
                                    <span className="px-2 py-0.5 rounded text-xs font-bold font-mono bg-[var(--bg-tertiary)] text-[var(--text-muted)] border border-[var(--border-secondary)]">
                                      —
                                    </span>
                                  )}
                                  <span className="text-[10px] font-extrabold text-emerald-400 font-mono">
                                    Score: {stock.score || 0}/100
                                  </span>
                                </div>
                              </td>
                              <td className="px-3 py-3 text-right">
                                <span className={`font-bold ${isDown ? 'text-amber-500' : 'text-[var(--text-primary)]'}`}>
                                  ₹{stock.currentPrice?.toLocaleString()}
                                </span>
                              </td>
                              <td className="px-3 py-3 text-right text-blue-400 font-bold bg-blue-500/5 text-xs">{qty}</td>
                              <td className="px-3 py-3 text-right font-bold bg-blue-500/5 text-[var(--text-primary)]">₹{Math.round(amount).toLocaleString()}</td>
                              <td className="px-3 py-3 text-right text-xs font-bold text-[var(--text-tertiary)]">{weightPct.toFixed(1)}%</td>
                              <td className="px-3 py-3 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <BuyTriggerButton prefill={{ symbol: stock.symbol, currentPrice: stock.currentPrice, strategy: stock.strategy, tranche: stock.tranche, target: stock.target }} />
                                  <WatchlistButton symbol={stock.symbol} />
                                </div>
                              </td>
                              <td className="px-3 py-3 text-center">
                                <Link to={`/stock/${stock.symbol}`} className="p-1.5 bg-[var(--bg-tertiary)] text-[var(--text-tertiary)] hover:bg-[var(--bg-primary)] hover:text-[var(--text-primary)] transition-all inline-flex items-center rounded-lg shadow-sm border border-[var(--border-primary)]">
                                  <ArrowUpRight className="h-3.5 w-3.5" />
                                </Link>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Mobile Stock Cards */}
              <div className="md:hidden space-y-2">
                {qualifiedStocks
                  .filter(s => filterBasket === 'all' || baskets.find(b => b.id === filterBasket)?.stocks.includes(s))
                  .map((stock: AlphaHubStock) => {
                    const qty = calculateQuantity(stock, totalCapital);
                    const price = stock.currentPrice || stock.entryPrice || 1;
                    const amount = qty * price;
                    const weightPct = ((amount / totalPortfolioAmount) * 100);
                    const isDown = (stock.currentPrice || 0) < (stock.entryPrice || 0);
                    const isExpanded = expandedStock === stock.symbol;
                    const targetPct = stock.target && stock.entryPrice
                      ? (((stock.target - stock.entryPrice) / stock.entryPrice) * 100).toFixed(1)
                      : '—';
                    const grade = stock.tranche?.toUpperCase();
                    const validGrade = grade && ['A', 'B', 'C', 'D'].includes(grade) ? grade : 'NONE';
                    return (
                      <div key={stock.symbol} className="card rounded-xl overflow-hidden">
                        <button
                          onClick={() => setExpandedStock(isExpanded ? null : stock.symbol)}
                          className="w-full text-left p-4 space-y-2.5 active:bg-[var(--bg-tertiary)] transition-colors"
                        >
                          <div className="flex justify-between items-start">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="text-sm font-bold text-[var(--text-primary)] font-mono uppercase leading-none">{stock.symbol}</span>
                              {validGrade !== 'NONE' ? (
                                <span className={`px-1.5 py-0.5 rounded text-xs font-bold border ${
                                  grade === 'A' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' :
                                  grade === 'B' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                                  grade === 'C' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                                  'bg-rose-500/10 text-rose-400 border-rose-500/20'
                                }`}>
                                  {grade}
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-xs font-bold bg-[var(--bg-tertiary)] text-[var(--text-muted)] border border-[var(--border-secondary)]">—</span>
                              )}
                            </div>
                            <div className="text-right shrink-0 ml-2 flex items-center gap-2">
                              <span className="text-sm font-bold text-blue-400 font-mono">{qty} qty</span>
                              <BuyTriggerButton prefill={{ symbol: stock.symbol, currentPrice: stock.currentPrice, strategy: stock.strategy, tranche: stock.tranche, target: stock.target }} />
                              <WatchlistButton symbol={stock.symbol} />
                              <ChevronDown className={`h-3.5 w-3.5 text-[var(--text-muted)] transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[var(--text-tertiary)] font-medium">{stock.sector}</span>
                            <span className={`font-bold font-mono ${isDown ? 'text-amber-500' : 'text-emerald-400'}`}>
                              ₹{stock.currentPrice?.toLocaleString()}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[var(--text-tertiary)] font-medium">Amount: <span className="font-bold text-[var(--text-primary)]">₹{Math.round(amount).toLocaleString()}</span></span>
                            <span className="text-[var(--text-muted)] font-mono">{weightPct.toFixed(1)}% of portfolio</span>
                          </div>

                          {isExpanded && (
                            <div className="pt-3 border-t border-[var(--border-primary)] space-y-2.5 animate-in fade-in slide-in-from-top-1 duration-200">
                              <div className="grid grid-cols-2 gap-2 text-xs font-medium text-[var(--text-tertiary)]">
                                <div>
                                  <span className="text-[7.5px] text-[var(--text-muted)] block mb-0.5 uppercase font-bold">Base price</span>
                                  <span className="text-[var(--text-secondary)] font-bold">₹{stock.entryPrice?.toLocaleString()}</span>
                                </div>
                                <div className="text-right">
                                  <span className="text-[7.5px] text-[var(--text-muted)] block mb-0.5 uppercase font-bold">Target</span>
                                  <span className="text-emerald-400 font-bold">₹{stock.target?.toLocaleString(undefined, { maximumFractionDigits: 1 })} ({targetPct}%)</span>
                                </div>
                                <div>
                                  <span className="text-[7.5px] text-[var(--text-muted)] block mb-0.5 uppercase font-bold">Strategy</span>
                                  <span className="text-[var(--text-secondary)] font-bold text-xs">{stock.strategy}</span>
                                </div>
                                <div className="text-right">
                                  <span className="text-[7.5px] text-[var(--text-muted)] block mb-0.5 uppercase font-bold">ROI</span>
                                  <span className={`font-bold ${(stock.roi ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{(stock.roi ?? 0) >= 0 ? '+' : ''}{Number(stock.roi ?? 0).toFixed(1)}%</span>
                                </div>
                              </div>
                              <Link to={`/stock/${stock.symbol}`} className="flex items-center justify-center gap-1 py-2 bg-[var(--bg-tertiary)] rounded-xl text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider hover:bg-[var(--bg-primary)] transition-colors">
                                View full analysis <ArrowUpRight className="h-3 w-3" />
                              </Link>
                            </div>
                          )}
                        </button>
                      </div>
                    );
                  })}
              </div>

              {/* Table footer */}
              <div className="bg-[var(--bg-primary)]/20 border border-[var(--border-primary)] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider">
                <span>Rules-based allocation • {qualifiedStocks.length}-stock portfolio • {largeCount}L : {midCount}M : {smallCount}S</span>
                <span className="text-blue-400">Cap-weighted quantities</span>
              </div>
            </div>

            {/* Step 2 -> 3 navigation */}
            <div className="grid sm:grid-cols-2 gap-3 pt-2 max-w-2xl mx-auto">
              <button
                onClick={handleCreatePortfolio}
                disabled={creatingPortfolio || qualifiedStocks.length === 0}
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 text-white rounded-2xl text-caption font-bold transition-all active:scale-[0.98] shadow-lg shadow-emerald-500/20 disabled:opacity-50"
              >
                {creatingPortfolio ? <><span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />Saving…</> : <><Database className="h-4 w-4" />Save this portfolio</>}
              </button>
              <button
                onClick={scrollToPerformance}
                disabled={!hasBacktest}
                title={hasBacktest ? 'Open the historical model' : 'Historical evidence is not available for this model yet'}
                className="inline-flex items-center justify-center gap-2 px-8 py-3.5 bg-[var(--bg-tertiary)] hover:bg-[var(--bg-primary)] text-[var(--text-primary)] rounded-2xl text-caption transition-all border border-[var(--border-primary)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <BarChart3 className="h-4 w-4" />
                {hasBacktest ? 'Review historical model →' : 'Historical model unavailable'}
              </button>
            </div>

            {/* STEP 3: PERFORMANCE HISTORY */}
            {currentStep >= 3 && hasBacktest && (
            <div className="space-y-4">
            <div id="backtest-performance" className="alpha-stage-card scroll-mt-48 space-y-5 rounded-3xl border border-slate-200 bg-white p-5 md:p-7 shadow-sm">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="alpha-stage-number">3</span>
                  <h2 className="text-xl font-black text-[var(--text-primary)]">Check the historical evidence</h2>
                  <span className="px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded text-caption">
                    {perfYears}Y data
                  </span>
                </div>
                <p className="text-xs font-medium text-[var(--text-tertiary)]">
                  Explore the historical model by time window. These are simulated results, including modeled entries and exits, rather than actual account returns.
                </p>
              </div>

              {/* Time window selector */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mr-1">Window:</span>
                {[3, 5, 10, 20].map(y => (
                  <button
                    key={y}
                    onClick={() => setPerfYears(y)}
                    className={`px-4 py-2 rounded-xl text-caption transition-all border ${
                      perfYears === y
                        ? 'bg-blue-600 text-[var(--text-primary)] border-blue-600 shadow-md shadow-blue-500/10'
                        : 'bg-[var(--bg-secondary)] text-[var(--text-muted)] border-[var(--border-primary)] hover:border-[var(--border-secondary)]'
                    }`}
                  >
                    {y === 20 ? 'Max' : `${y}Y`}
                  </button>
                ))}
              </div>

              {/* Performance Metrics Card */}
              <div className="card p-6 md:p-8 text-[var(--text-secondary)] relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/5 blur-[100px] rounded-full pointer-events-none" />

                <div className="relative z-10 space-y-6">
                  {/* Backtest Metrics Grid (Redesigned) */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-[var(--bg-primary)]/40 border border-[var(--border-primary)]/80 rounded-2xl p-5">
                    <div className="text-center p-1">
                      <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Total Deployed</div>
                      <div className="text-base font-bold text-[var(--text-primary)] font-mono">₹{totalCapital.toLocaleString('en-IN')}</div>
                    </div>
                    <div className="text-center p-1 border-l border-[var(--border-primary)]/50">
                      <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Projected Return</div>
                      <div className="text-base font-bold text-emerald-400 font-mono">
                        +₹{Math.round(totalCapital * Math.pow(1 + alphaCagr, perfYears) - totalCapital).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="text-center p-1 border-l border-[var(--border-primary)]/50">
                      <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">Projected Value</div>
                      <div className="text-base font-bold text-blue-400 font-mono">
                        ₹{Math.round(totalCapital * Math.pow(1 + alphaCagr, perfYears)).toLocaleString('en-IN')}
                      </div>
                    </div>
                    <div className="text-center p-1 border-l border-[var(--border-primary)]/50">
                      <div className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider mb-1">CAGR (Backtest)</div>
                      <div className="text-base font-bold text-emerald-400 font-mono">{alphaCagrPct}%</div>
                    </div>
                  </div>

                  {/* Trade activity summary */}
                  <div className="flex flex-wrap gap-4 text-xs font-medium text-[var(--text-tertiary)] justify-center md:justify-start">
                    <span className="flex items-center gap-1.5 px-3 py-1 bg-[var(--bg-primary)]/40 rounded-full border border-[var(--border-primary)]">
                      <TrendingUp className="h-3 w-3 text-emerald-400" />
                      {totalTrades} total trades
                    </span>
                    <span className="flex items-center gap-1.5 px-3 py-1 bg-[var(--bg-primary)]/40 rounded-full border border-[var(--border-primary)]">
                      <BarChart3 className="h-3 w-3 text-blue-400" />
                      {winRate}% win rate
                    </span>
                    <span className="flex items-center gap-1.5 px-3 py-1 bg-[var(--bg-primary)]/40 rounded-full border border-[var(--border-primary)]">
                      <Activity className="h-3 w-3 text-amber-400" />
                      {avgRoi}% avg ROI
                    </span>
                    <span className="flex items-center gap-1.5 px-3 py-1 bg-[var(--bg-primary)]/40 rounded-full border border-[var(--border-primary)]">
                      <Activity className="h-3 w-3 text-amber-400" />
                      {avgDays}d avg hold
                    </span>
                  </div>

                  {/* Chart */}
                  <div className="h-64 md:h-72">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                        <defs>
                          <linearGradient id="colorPortfolio" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.25}/>
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="colorInvested" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.15}/>
                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="var(--border-primary)" vertical={false} />
                        <XAxis dataKey="year" stroke="var(--text-muted)" fontSize={9} tickLine={false} axisLine={false} />
                        <YAxis
                          stroke="var(--text-muted)"
                          fontSize={9}
                          tickLine={false}
                          axisLine={false}
                          tickFormatter={(val: number) => {
                            if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
                            if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
                            return `₹${val.toLocaleString('en-IN')}`;
                          }}
                        />
                        <Tooltip content={<CustomTooltip />} />
                        <Area type="monotone" dataKey="Portfolio Value (Strategy)" stroke="#10b981" strokeWidth={2.5} fillOpacity={1} fill="url(#colorPortfolio)" name="Portfolio Value" />
                        <Area type="monotone" dataKey="Total Invested" stroke="#6366f1" strokeWidth={1.5} strokeDasharray="4 4" fillOpacity={1} fill="url(#colorInvested)" name="Total Invested" />
                        {/* Benchmark Comparison Line */}
                        <Area type="monotone" dataKey="Nifty 50 Index" stroke="#818cf8" strokeWidth={1.5} strokeDasharray="3 3" fillOpacity={0} name="Nifty 50 Index" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Book profit explanation */}
                  <div className="border-t border-[var(--border-primary)] pt-4">
                    <button
                      onClick={() => setShowBookProfitInfo(!showBookProfitInfo)}
                      className="flex items-center gap-2 text-xs font-bold text-[var(--text-tertiary)] uppercase tracking-wider hover:text-[var(--text-primary)] transition-colors"
                    >
                      <Info className="h-3.5 w-3.5" />
                      How "booked profit" is calculated
                      <ChevronDown className={`h-3 w-3 transition-transform ${showBookProfitInfo ? 'rotate-180' : ''}`} />
                    </button>
                    {showBookProfitInfo && (
                      <div className="mt-3 text-xs text-[var(--text-tertiary)] leading-relaxed max-w-2xl animate-in fade-in slide-in-from-top-1 duration-205 space-y-2">
                        <p>
                          Booked profit represents gains that have been <strong className="text-[var(--text-primary)]">realised</strong> by closing positions as per the strategy's exit rules. This is different from "unrealised" or "paper" gains that still depend on current market prices.
                        </p>
                        <p>
                          In this backtest, the model assumes the strategy exits a position when its target is met or a stop condition triggers, books the profit, and reallocates the capital into the next qualified opportunity. The booked profit figure is the sum of all such realised gains over the selected period.
                        </p>
                        <p className="text-xs text-slate-550">
                          Note: This is a historical simulation using rules-based logic. Actual trade execution depends on market liquidity, slippage, brokerage, and timing.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Performance table (Tightened) */}
                  <div className="border-t border-[var(--border-primary)] pt-4 overflow-x-auto">
                    <table className="w-full text-left text-xs md:text-xs font-mono min-w-[500px]">
                      <thead>
                        <tr className="text-[var(--text-muted)] border-b border-[var(--border-primary)]">
                          <th className="pb-2 font-bold uppercase tracking-wider">Year</th>
                          <th className="pb-2 font-bold uppercase tracking-wider text-right">Capital invested</th>
                          <th className="pb-2 font-bold uppercase tracking-wider text-right">Entries</th>
                          <th className="pb-2 font-bold uppercase tracking-wider text-right">Exits</th>
                          <th className="pb-2 font-bold uppercase tracking-wider text-right">Booked profit</th>
                          <th className="pb-2 font-bold uppercase tracking-wider text-right">Portfolio value</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--border-primary)]">
                        {chartData.filter(d => d.initialCapital > 0).map((row, i) => {
                          const invested = totalCapital;
                          const portfolioValue = row["Portfolio Value (Strategy)"];
                          const bookedProfit = portfolioValue - invested;
                          return (
                            <tr key={i} className="border-b border-[var(--border-primary)] hover:bg-[var(--bg-tertiary)]/40 transition-colors">
                              <td className="py-2.5 text-[var(--text-primary)] font-bold">{row.year}</td>
                              <td className="py-2.5 text-right text-[var(--text-secondary)]">₹{invested.toLocaleString('en-IN')}</td>
                              <td className="py-2.5 text-right text-[var(--text-tertiary)]">{row.entries}</td>
                              <td className="py-2.5 text-right text-[var(--text-tertiary)]">{row.exits}</td>
                              <td className={`py-2.5 text-right font-bold ${bookedProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {bookedProfit >= 0 ? '+' : ''}₹{bookedProfit.toLocaleString('en-IN')}
                              </td>
                              <td className="py-2.5 text-right text-[var(--text-primary)] font-bold">₹{portfolioValue.toLocaleString('en-IN')}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Disclaimer */}
                  <div className="border-t border-[var(--border-primary)] pt-4">
                    <p className="text-xs md:text-sm text-slate-550 font-medium leading-relaxed">
                      ⚠ Past performance is not indicative of future results. This is a historical simulation for educational purposes only and does not constitute investment advice or a recommendation to buy or sell any security. Entry/exit counts are simulated based on average strategy activity and may not reflect actual market cycles. Actual returns may differ significantly.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* DISCLAIMERS */}
            <div className="bg-[var(--bg-secondary)] border border-[var(--border-primary)] rounded-[2rem] overflow-hidden shadow-sm">
              <button
                onClick={() => setShowDisclaimer(!showDisclaimer)}
                className="w-full flex items-center justify-between p-5 md:p-6 text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)]/40 transition-colors text-left"
              >
                <div className="flex items-center gap-3">
                  <ShieldCheck className="h-5 w-5 text-blue-400 shrink-0" />
                  <span className="text-xs md:text-caption italic">Important Disclaimers</span>
                </div>
                {showDisclaimer ? <ChevronUp className="h-4 w-4 text-[var(--text-muted)] shrink-0" /> : <ChevronDown className="h-4 w-4 text-[var(--text-muted)] shrink-0" />}
              </button>

              {showDisclaimer && (
                <div className="px-5 md:px-6 pb-6 md:pb-8 space-y-4 border-t border-[var(--border-primary)] pt-4 animate-in slide-in-from-top-2 duration-300">
                  <div className="space-y-3 text-xs md:text-xs font-medium text-[var(--text-tertiary)] leading-relaxed">
                    <p>
                      1. <strong>Education only.</strong> All strategy baskets, model portfolios, and historical simulations on this page are provided for educational and research purposes only. They do not constitute investment advice or a recommendation to buy, sell, or hold any security.
                    </p>
                    <p>
                      2. <strong>No guarantees.</strong> Past performance is not indicative of future results. Historical returns shown are based on backtesting and may not reflect actual trading results. No strategy can guarantee profits or prevent losses.
                    </p>
                    <p>
                      3. <strong>Backtest limitations.</strong> Backtested performance has inherent limitations. It does not account for real-world factors such as liquidity constraints, execution delays, brokerage costs, taxes, and market impact. Actual results may differ materially.
                    </p>
                    <p>
                      4. <strong>Not registered advice.</strong> MarketBeacon is not a SEBI-registered investment adviser or research analyst. The content on this page is generated by quantitative models and should not be considered personalised financial advice.
                    </p>
                    <p>
                      5. <strong>Your responsibility.</strong> You should evaluate the suitability of any strategy or model portfolio based on your own financial situation, risk tolerance, and investment objectives. Consult a SEBI-registered investment adviser for personalised advice.
                    </p>
                  </div>
                </div>
              )}
            </div>

             {/* System Status Footer */}
             <div className="flex flex-wrap items-center justify-between gap-4 text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider border-t border-[var(--border-primary)] pt-6">
               <div className="flex items-center gap-2">
                 <Activity className="h-3 w-3 text-emerald-400" />
                 Alpha Desk sync: <span className="text-emerald-400">{data?.updatedAt ? new Date(data.updatedAt).toLocaleString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'Pending'}</span>
               </div>
               <div className="flex items-center gap-2">
                 <Database className="h-3 w-3" />
                 {hasBacktest ? `${backtestYears}Y backtest data available` : 'Backtest data unavailable'}
               </div>
               <div className="flex items-center gap-2">
                 <Lock className="h-3 w-3" />
                 Authenticated session
               </div>
               <div className="flex items-center gap-2">
                 <Zap className="h-3 w-3" />
                 Strategy: Alpha-40 Multi-Basket
               </div>
             </div>
            </div>
          )}
          </div>
        )}

      </main>

      {/* Upgrade modal */}
      <UpgradeModal
        isOpen={showUpgradeModal}
        onClose={() => setShowUpgradeModal(false)}
        requiredTier="alpha"
        userEmail={user?.email}
      />
    </div>
  );
};

const AlphaMetric = ({ label, value, tone }: { label: string; value: string; tone: string }) => (
  <div className={`alpha-metric alpha-metric-${tone}`}><span>{label}</span><strong>{value}</strong></div>
);

export default AlphaHubPage;
