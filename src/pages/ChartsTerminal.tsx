import React, { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { createChart, ColorType, CandlestickSeries, LineSeries, HistogramSeries, createSeriesMarkers } from 'lightweight-charts';
import type { IChartApi, ISeriesApi } from 'lightweight-charts';
import { 
  Search, 
  Download, 
  Activity, 
  ShieldCheck, 
  Target, 
  Info,
  RefreshCw,
  Sparkles,
  ArrowUpRight,
  ArrowLeft,
  Layers,
  CheckCircle2,
  AlertTriangle,
  BarChart3
} from 'lucide-react';
import { safeJsonParse, getApiUrl } from '../lib/api-utils';
import type { HistoryQuote, FundamentalData, ABCDNode } from '../types';
import { BASKETS, STRATEGIES } from '../data/stocks';
import { InfoTooltip } from '../components/ui/InfoTooltip';
import DataFreshnessBadge from '../components/ui/DataFreshnessBadge';
import Breadcrumbs from '../components/ui/Breadcrumbs';
import { FUNDA_INFO_MAP } from '../data/fundaInfo';
import TierGate from '../components/gates/TierGate';
import { BuyTriggerButton } from '../components/modals/BuyStockModal';

const API_URL = getApiUrl();



interface StockSearchResult {
  symbol: string;
  baskets: string[];
  price: number;
  change: number;
  peMedians: {
    pe3Y?: number;
    pe5Y?: number;
    pe10Y?: number;
  };
}

const STRATEGY_NAMES: Record<string, string> = {
  'ENVELOPE_LONG': 'Envelope Long',
  'ENVELOPE_SHORT': 'Envelope Short',
  'BOLLINGER': 'Bollinger Band',
  '52W_HIGH_LOW': '52-Week High/Low',
  'CUP_HANDLE_ABCD': 'Cup & Handle + ABCD',
  'SMA_BCD': 'SMA + BCD',
  'SR_STRATEGY': 'Support & Resistance (S&R)',
  'SIXTY_SEVEN_FUNDA': 'Institutional Reset (67%)',
  'TWENTY_RALLY_RETEST': 'Velocity Retest (20%)',
  'SHORT_TERM_ABCD': 'Short Term Investing (ABCD)'
};

import { useTheme } from '../context/ThemeContext';
import { ConfidenceGauge } from '../components/ui/ConfidenceGauge';
import { useWakeLock } from '../hooks/useWakeLock';

const ChartsTerminal: React.FC = () => {
  return (
    <TierGate requiredTier="pro">
      <ChartsTerminalContent />
    </TierGate>
  );
};

const ChartsTerminalContent: React.FC = () => {
  useWakeLock();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialSymbol = searchParams.get('symbol') || 'RELIANCE';
  const returnPath = searchParams.get('return') || '/';
  const [symbol, setSymbol] = useState<string>(initialSymbol);
  const [selectedBasket, setSelectedBasket] = useState<string>('Elite Basket');
  const { theme } = useTheme();
  const [chartType, setChartType] = useState<'candles' | 'line'>('candles');
  
  // Data States
  const [historyData, setHistoryData] = useState<HistoryQuote[]>([]);
  const [fundamentals, setFundamentals] = useState<FundamentalData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [chartLoading, setChartLoading] = useState<boolean>(true);
  
  // Strategy States
  const [activeStrategyId, setActiveStrategyId] = useState<string | null>(null);

  // Search Autocomplete States
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<StockSearchResult[]>([]);
  const [showDropdown, setShowDropdown] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Chart Refs
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);

  // Overlays Toggles State
  const [showTargets, setShowTargets] = useState<boolean>(true);
  const [showVolume, setShowVolume] = useState<boolean>(true);
  const [showSr, setShowSr] = useState<boolean>(true);
  const [showPatterns, setShowPatterns] = useState<boolean>(true);
  const [showAllStrategies, setShowAllStrategies] = useState<boolean>(false);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Synchronize basket dropdown when symbol changes
  useEffect(() => {
    const foundBasket = Object.keys(BASKETS).find(basketKey => 
      (BASKETS[basketKey] || []).includes(symbol)
    );
    if (foundBasket && ['Elite Basket', 'Quality Basket', 'Growth Basket', 'Fallen Value Basket'].includes(foundBasket)) {
      setSelectedBasket(foundBasket);
    }
  }, [symbol]);

  const handleBasketChange = (basketName: string) => {
    setSelectedBasket(basketName);
    const stocksInBasket = BASKETS[basketName] || [];
    if (stocksInBasket.length > 0) {
      setSymbol(stocksInBasket[0]);
    }
  };

  // Handle autocomplete search
  useEffect(() => {
    if (searchQuery.trim().length < 1) {
      setSearchResults([]);
      return;
    }
    const delayDebounce = setTimeout(async () => {
      try {
        const res = await fetch(`${API_URL}/api/search/stock?q=${searchQuery}`);
        const data = await safeJsonParse(res);
        if (res.ok && data.results) {
          setSearchResults(data.results);
        }
      } catch (e) {
        console.error('Search failed', e);
      }
    }, 250);
    return () => clearTimeout(delayDebounce);
  }, [searchQuery]);

  // Load Stock Data (History & Fundamentals)
  const loadStockData = async (targetSymbol: string) => {
    setChartLoading(true);
    try {
      // 1. Fundamentals
      const fundRes = await fetch(`${API_URL}/api/stock-fundamentals?symbol=${targetSymbol}&t=${Date.now()}`);
      const fundData = await safeJsonParse(fundRes);
      if (fundRes.ok && !fundData.error) {
        setFundamentals(fundData);
        // Auto-select first active setup strategy
        if (fundData.strategies) {
          // Auto-select the live buy-zone strategy regardless of basket: the backend now
          // evaluates every strategy through the fundamental gate (basket = 'ALL'), so basket
          // membership is a display/priority concern, never a signal blocker.
          const buyZoneStrat = Object.keys(fundData.strategies).find(
            k => fundData.strategies[k].isBuyZone
          );
          if (buyZoneStrat) {
            setActiveStrategyId(buyZoneStrat);
          } else {
            // Fallback to the first strategy that produced a signal for this stock
            const firstStrat = Object.keys(fundData.strategies).find(k => fundData.strategies[k]);
            setActiveStrategyId(firstStrat || null);
          }
        }
      } else {
        console.error('Error fetching fundamentals', fundData.error);
      }

      // 2. History
      const histRes = await fetch(`${API_URL}/api/stock-history?symbol=${targetSymbol}`);
      const histData = await safeJsonParse(histRes);
      if (histRes.ok && histData.history) {
        setHistoryData(histData.history);
      } else {
        console.error('Error fetching history', histData.error);
      }
    } catch (e) {
      console.error('Failed to load stock data', e);
    } finally {
      setLoading(false);
      setChartLoading(false);
    }
  };

  useEffect(() => {
    loadStockData(symbol);
  }, [symbol]);

  // Render/Re-render TradingView Chart
  useEffect(() => {
    if (!chartContainerRef.current || historyData.length === 0) return;

    // Clear previous chart
    if (chartRef.current) {
      chartRef.current.remove();
    }

    const containerWidth = chartContainerRef.current.clientWidth;
    const containerHeight = Math.min(520, typeof window !== 'undefined' && window.innerWidth < 768 ? Math.floor(window.innerHeight * 0.45) : 520);

    const isDark = true;
    
    // Create new chart instance
    const chart = createChart(chartContainerRef.current, {
      width: containerWidth,
      height: containerHeight,
      layout: {
        background: { 
          type: ColorType.Solid, 
          color: isDark ? '#0f172a' : '#ffffff' 
        },
        textColor: isDark ? '#94a3b8' : '#334155',
      },
      grid: {
        vertLines: { color: isDark ? 'rgba(30, 41, 59, 0.5)' : 'rgba(241, 245, 249, 0.9)' },
        horzLines: { color: isDark ? 'rgba(30, 41, 59, 0.5)' : 'rgba(241, 245, 249, 0.9)' },
      },
      crosshair: {
        mode: 1,
        vertLine: {
          color: isDark ? '#475569' : '#94a3b8',
          width: 1,
          style: 3,
          labelBackgroundColor: isDark ? '#1e293b' : '#64748b',
        },
        horzLine: {
          color: isDark ? '#475569' : '#94a3b8',
          width: 1,
          style: 3,
          labelBackgroundColor: isDark ? '#1e293b' : '#64748b',
        },
      },
      timeScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
        timeVisible: true,
        secondsVisible: false,
      },
      rightPriceScale: {
        borderColor: isDark ? '#1e293b' : '#e2e8f0',
      }
    });

    chartRef.current = chart;

    // Format historical data and filter duplicates to prevent lightweight-charts crashes
    const rawSorted = [...historyData].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
    const seenTimes = new Set<string>();
    const sortedHistory: HistoryQuote[] = [];
    for (const q of rawSorted) {
      if (q.time && !seenTimes.has(q.time)) {
        seenTimes.add(q.time);
        sortedHistory.push(q);
      }
    }
    
    const formattedQuotes = sortedHistory.map(q => ({
      time: q.time,
      open: Number(q.open),
      high: Number(q.high),
      low: Number(q.low),
      close: Number(q.close),
    }));

    const formattedVolumes = sortedHistory.map(q => ({
      time: q.time,
      value: Number(q.volume || 0),
      color: Number(q.close) >= Number(q.open) ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)',
    }));

    let mainSeries: ISeriesApi<'Candlestick'> | ISeriesApi<'Line'> | null = null;

    // Add main series
    if (chartType === 'candles') {
      mainSeries = chart.addSeries(CandlestickSeries, {
        upColor: '#10b981',
        downColor: '#ef4444',
        borderUpColor: '#10b981',
        borderDownColor: '#ef4444',
        wickUpColor: '#10b981',
        wickDownColor: '#ef4444',
      });
      mainSeries.setData(formattedQuotes);
    } else {
      mainSeries = chart.addSeries(LineSeries, {
        color: '#3b82f6',
        lineWidth: 2,
      });
      mainSeries.setData(formattedQuotes.map(q => ({ time: q.time, value: q.close })));
    }

    // Math calculations for indicators
    const calculateBollingerBands = (prices: number[], period = 20, multiplier = 2.5) => {
      const basis: number[] = [];
      const upper: number[] = [];
      const lower: number[] = [];
      for (let i = 0; i < prices.length; i++) {
        if (i < period - 1) {
          basis.push(NaN);
          upper.push(NaN);
          lower.push(NaN);
          continue;
        }
        const slice = prices.slice(i - period + 1, i + 1);
        const avg = slice.reduce((sum, val) => sum + val, 0) / period;
        basis.push(avg);
        const squareDiffs = slice.map(v => Math.pow(v - avg, 2));
        const stdDev = Math.sqrt(squareDiffs.reduce((sum, val) => sum + val, 0) / period);
        upper.push(avg + (multiplier * stdDev));
        lower.push(avg - (multiplier * stdDev));
      }
      return { basis, upper, lower };
    };

    const calculateEnvelope = (prices: number[], period = 200, percentage = 14) => {
      const basis: number[] = [];
      const upper: number[] = [];
      const lower: number[] = [];
      for (let i = 0; i < prices.length; i++) {
        if (i < period - 1) {
          basis.push(NaN);
          upper.push(NaN);
          lower.push(NaN);
          continue;
        }
        const slice = prices.slice(i - period + 1, i + 1);
        const avg = slice.reduce((sum, val) => sum + val, 0) / period;
        basis.push(avg);
        upper.push(avg * (1 + percentage / 100));
        lower.push(avg * (1 - percentage / 100));
      }
      return { basis, upper, lower };
    };

    // Add Strategy Price Lines on Main Series
    if (showTargets && fundamentals && fundamentals.strategies && activeStrategyId && mainSeries) {
      const strat = fundamentals.strategies[activeStrategyId];
      if (strat && typeof strat === 'object') {
        const isDark = true;
        
        // Auto-scale price scale so Target and Entry lines are visible without squishing candles
        const targetVal = strat.target ? Number(strat.target) : null;
        const entryVal = strat.entryPrice ? Number(strat.entryPrice) : null;
        if (targetVal || entryVal) {
          mainSeries.applyOptions({
            autoscaleInfoProvider: (original: any) => {
              const res = original();
              if (res && res.priceRange) {
                let min = res.priceRange.minValue;
                let max = res.priceRange.maxValue;
                if (entryVal && entryVal > 0) min = Math.min(min, entryVal * 0.96);
                // Cap max expansion to 35% above visible max price so candles maintain natural height
                if (targetVal && targetVal > 0) {
                  const cappedTarget = Math.min(res.priceRange.maxValue * 1.35, targetVal * 1.04);
                  max = Math.max(max, cappedTarget);
                }
                return {
                  priceRange: {
                    minValue: min,
                    maxValue: max,
                  },
                };
              }
              return res;
            },
          });
        }

        // 1. Entry Price Line
        if (strat.entryPrice) {
          mainSeries.createPriceLine({
            price: Number(strat.entryPrice),
            color: '#10b981', // emerald green
            lineWidth: 2,
            lineStyle: 2, // dashed
            axisLabelVisible: true,
            title: `Tranche ${strat.tranche || 'A'}: ₹${strat.entryPrice}`,
          });
        }
        
        // 2. Target Price Line (Model Ref)
        if (strat.target) {
          mainSeries.createPriceLine({
            price: Number(strat.target),
            color: '#3b82f6', // blue
            lineWidth: 2,
            lineStyle: 2, // dashed
            axisLabelVisible: true,
            title: `Target / Model Ref: ₹${strat.target}`,
          });
        }

        // 4. ABCD Points (Tranches)
        if (strat.abcd) {
          Object.entries(strat.abcd).forEach(([key, val]: [string, ABCDNode]) => {
            if (val && val.price) {
              const p = Number(val.price);
              if (p !== Number(strat.entryPrice) && p !== Number(strat.target)) {
                mainSeries.createPriceLine({
                  price: p,
                  color: isDark ? '#475569' : '#94a3b8', // slate/gray
                  lineWidth: 1,
                  lineStyle: 3, // dotted
                  axisLabelVisible: true,
                  title: `Tranche ${key.toUpperCase()}: ₹${p}`,
                });
              }
            }
          });
        }

        // 5. Shaded Accumulation Setup Zone
        if (strat.entryPrice) {
          const entry = Number(strat.entryPrice);
          let bottomLimit = entry;
          if (strat.abcd) {
            const prices = Object.values(strat.abcd)
              .map(v => Number(v?.price))
              .filter(p => !isNaN(p) && p > 0);
            if (prices.length > 0) {
              bottomLimit = Math.min(...prices);
            }
          }
          if (bottomLimit === entry) {
            bottomLimit = entry * 0.9;
          }
          
          if (entry > bottomLimit) {
            const steps = 10;
            const stepSize = (entry - bottomLimit) / steps;
            for (let i = 0; i <= steps; i++) {
              const p = bottomLimit + (i * stepSize);
              mainSeries.createPriceLine({
                price: p,
                color: isDark ? 'rgba(16, 185, 129, 0.04)' : 'rgba(16, 185, 129, 0.06)',
                lineWidth: 1,
                lineStyle: 0, // Solid
                axisLabelVisible: false,
                title: i === Math.floor(steps / 2) ? 'ACCUMULATION ZONE (SAFE VALUE BAND)' : '',
              });
            }
          }
        }
      }
    }

    // Draw Bollinger Bands Channel if active and toggled
    if (activeStrategyId === 'BOLLINGER' && showPatterns && sortedHistory.length > 20) {
      const closePrices = sortedHistory.map(q => Number(q.close));
      const { basis, upper, lower } = calculateBollingerBands(closePrices);
      
      const basisSeries = chart.addSeries(LineSeries, {
        color: '#64748b',
        lineWidth: 1,
        lineStyle: 2,
        title: 'BB Basis'
      });
      basisSeries.setData(sortedHistory.map((q, idx) => ({ time: q.time, value: basis[idx] })).filter(v => !isNaN(v.value)));

      const upperSeries = chart.addSeries(LineSeries, {
        color: '#ef4444',
        lineWidth: 2,
        title: 'BB Upper'
      });
      upperSeries.setData(sortedHistory.map((q, idx) => ({ time: q.time, value: upper[idx] })).filter(v => !isNaN(v.value)));

      const lowerSeries = chart.addSeries(LineSeries, {
        color: '#10b981',
        lineWidth: 2,
        title: 'BB Lower'
      });
      lowerSeries.setData(sortedHistory.map((q, idx) => ({ time: q.time, value: lower[idx] })).filter(v => !isNaN(v.value)));
    }

    // Draw Envelope Channel if active and toggled
    if ((activeStrategyId === 'ENVELOPE_LONG' || activeStrategyId === 'ENVELOPE_SHORT') && showPatterns && sortedHistory.length > 50) {
      const closePrices = sortedHistory.map(q => Number(q.close));
      const { basis, upper, lower } = calculateEnvelope(closePrices, 200, 14);
      
      const basisSeries = chart.addSeries(LineSeries, {
        color: '#64748b',
        lineWidth: 1,
        lineStyle: 2,
        title: 'EMA Basis'
      });
      basisSeries.setData(sortedHistory.map((q, idx) => ({ time: q.time, value: basis[idx] })).filter(v => !isNaN(v.value)));

      const upperSeries = chart.addSeries(LineSeries, {
        color: '#ef4444',
        lineWidth: 2,
        title: 'Envelope Upper'
      });
      upperSeries.setData(sortedHistory.map((q, idx) => ({ time: q.time, value: upper[idx] })).filter(v => !isNaN(v.value)));

      const lowerSeries = chart.addSeries(LineSeries, {
        color: '#10b981',
        lineWidth: 2,
        title: 'Envelope Lower'
      });
      lowerSeries.setData(sortedHistory.map((q, idx) => ({ time: q.time, value: lower[idx] })).filter(v => !isNaN(v.value)));
    }

    // Draw swing Support & Resistance Pivots if toggled
    if (showSr && sortedHistory.length > 30) {
      const closePrices = sortedHistory.map(q => Number(q.close));
      const peaks: number[] = [];
      const troughs: number[] = [];
      const k = 5; // swing lookback
      
      for (let i = k; i < closePrices.length - k; i++) {
        let isPeak = true;
        let isTrough = true;
        for (let j = i - k; j <= i + k; j++) {
          if (j === i) continue;
          if (closePrices[j] >= closePrices[i]) isPeak = false;
          if (closePrices[j] <= closePrices[i]) isTrough = false;
        }
        if (isPeak) peaks.push(closePrices[i]);
        if (isTrough) troughs.push(closePrices[i]);
      }
      
      const uniquePeaks = [...new Set(peaks)].sort((a, b) => b - a).slice(0, 3);
      const uniqueTroughs = [...new Set(troughs)].sort((a, b) => a - b).slice(0, 3);
      const isDark = true;

      uniquePeaks.forEach(p => {
        mainSeries.createPriceLine({
          price: p,
          color: isDark ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.45)',
          lineWidth: 1,
          lineStyle: 3,
          axisLabelVisible: true,
          title: `Resistance: ₹${Math.round(p)}`
        });
      });

      uniqueTroughs.forEach(p => {
        mainSeries.createPriceLine({
          price: p,
          color: isDark ? 'rgba(16, 185, 129, 0.35)' : 'rgba(16, 185, 129, 0.45)',
          lineWidth: 1,
          lineStyle: 3,
          axisLabelVisible: true,
          title: `Support: ₹${Math.round(p)}`
        });
      });
    }

    // Draw Cup & Handle pattern outlines if active and toggled
    if (activeStrategyId === 'CUP_HANDLE_ABCD' && showPatterns && sortedHistory.length > 60) {
      const cupHistory = sortedHistory.slice(-60);
      const lowPrice = Math.min(...cupHistory.map(q => Number(q.close)));
      const lowIdx = cupHistory.findIndex(q => Number(q.close) === lowPrice);
      const startPrice = Number(cupHistory[0].close);
      const endPrice = Number(cupHistory[cupHistory.length - 1].close);
      
      const cupSeries = chart.addSeries(LineSeries, {
        color: '#f59e0b', // Gold
        lineWidth: 2,
        title: 'Cup Curve'
      });

      const h = lowIdx;
      const k = lowPrice;
      const xStart = 0;
      const a = (startPrice - k) / Math.pow(xStart - h, 2);

      const arcData = cupHistory.map((q, idx) => {
        const val = a * Math.pow(idx - h, 2) + k;
        return {
          time: q.time,
          value: idx < cupHistory.length - 10 ? val : NaN
        };
      }).filter(v => !isNaN(v.value));
      cupSeries.setData(arcData);

      const handleSeries = chart.addSeries(LineSeries, {
        color: '#f59e0b',
        lineWidth: 2,
        lineStyle: 1, // Dotted
        title: 'Handle Channel'
      });

      const handleData = cupHistory.slice(-10).map((q, idx) => {
        const slope = - (endPrice * 0.015) / 10;
        return {
          time: q.time,
          value: endPrice + (idx * slope)
        };
      });
      handleSeries.setData(handleData);
    }

    // Standard trigger markers for active strategy
    if (showPatterns) {
      const markers: any[] = [];
      const targetStratId = activeStrategyId;
      const strat = targetStratId ? fundamentals?.strategies?.[targetStratId] : null;
      if (strat && strat.triggerDate) {
        const matchCandle = sortedHistory.find(q => q.time === strat.triggerDate);
        if (matchCandle) {
          markers.push({
            time: matchCandle.time as any,
            position: 'belowBar',
            color: '#10b981',
            shape: 'arrowUp',
            text: 'SETUP TRIGGER',
          });
        }
      }
      createSeriesMarkers(mainSeries as any, markers as any);
    }

    // ── Strategy-specific visual indicators for strategies without custom overlays ──
    if (showPatterns && fundamentals?.strategies) {
      const strat = fundamentals.strategies[activeStrategyId || ''];
      const entryPrice = strat?.entryPrice;
      const targetPrice = strat?.target;
      const sortedPrices = [...sortedHistory].sort((a,b) => a.close - b.close);

      // 52W_HIGH/LOW
      if (activeStrategyId === '52W_HIGH_LOW' && sortedHistory.length > 0) {
        const high52 = sortedPrices[sortedPrices.length - 1]?.close;
        const low52 = sortedPrices[0]?.close;
        if (high52 && low52) {
          chart.addSeries(LineSeries, { color: '#8b5cf6', lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceFormat: { type: 'price' } }).setData([{ time: sortedHistory[0].time, value: high52 }, { time: sortedHistory[sortedHistory.length - 1].time, value: high52 }]);
          chart.addSeries(LineSeries, { color: '#a78bfa', lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceFormat: { type: 'price' } }).setData([{ time: sortedHistory[0].time, value: low52 }, { time: sortedHistory[sortedHistory.length - 1].time, value: low52 }]);
        }
      }

      // SMA 50/200 for SMA_BCD
      if (activeStrategyId === 'SMA_BCD' && sortedHistory.length > 200) {
        const sma50 = sortedHistory.slice(-50).reduce((acc: number, item: any) => item.close + acc, 0) / 50;
        const sma200 = sortedHistory.slice(-200).reduce((acc: number, item: any) => item.close + acc, 0) / 200;
        const t1 = sortedHistory[0].time;
        const t2 = sortedHistory[sortedHistory.length - 1].time;
        chart.addSeries(LineSeries, { color: '#f97316', lineWidth: 2, lastValueVisible: false, priceFormat: { type: 'price' } }).setData([{ time: t1, value: sma50 }, { time: t2, value: sma50 }]);
        chart.addSeries(LineSeries, { color: '#3b82f6', lineWidth: 2, lineStyle: 3, lastValueVisible: false, priceFormat: { type: 'price' } }).setData([{ time: t1, value: sma200 }, { time: t2, value: sma200 }]);
      }

      // 67% retracement for SIXTY_SEVEN_FUNDA
      if (activeStrategyId === 'SIXTY_SEVEN_FUNDA' && entryPrice && targetPrice && targetPrice !== entryPrice) {
        const retrace67 = entryPrice + (targetPrice - entryPrice) * 0.67;
        const tt1 = sortedHistory[0].time;
        const tt2 = sortedHistory[sortedHistory.length - 1].time;
        chart.addSeries(LineSeries, { color: '#f59e0b', lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceFormat: { type: 'price' } }).setData([{ time: tt1, value: retrace67 }, { time: tt2, value: retrace67 }]);
      }

      // 20% rally zone for TWENTY_RALLY_RETEST
      if (activeStrategyId === 'TWENTY_RALLY_RETEST' && entryPrice) {
        const rally20 = entryPrice * 1.2;
        const retestFloor = entryPrice * 0.95;
        const tt1 = sortedHistory[0].time;
        const tt2 = sortedHistory[sortedHistory.length - 1].time;
        chart.addSeries(LineSeries, { color: '#ec4899', lineWidth: 2, lastValueVisible: false, priceFormat: { type: 'price' } }).setData([{ time: tt1, value: rally20 }, { time: tt2, value: rally20 }]);
        chart.addSeries(LineSeries, { color: '#10b981', lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceFormat: { type: 'price' } }).setData([{ time: tt1, value: retestFloor }, { time: tt2, value: retestFloor }]);
      }
    }

    // Add volume series below if toggled
    if (showVolume) {
      const volumeSeries = chart.addSeries(HistogramSeries, {
        priceFormat: { type: 'volume' },
        priceScaleId: '',
      });
      volumeSeries.priceScale().applyOptions({
        scaleMargins: { top: 0.8, bottom: 0 },
      });
      volumeSeries.setData(formattedVolumes);
    }

    // Fit content to screen
    chart.timeScale().fitContent();

    // Handle resizing
    const handleResize = () => {
      if (chartContainerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: chartContainerRef.current.clientWidth,
        });
      }
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (chartRef.current) {
        chartRef.current.remove();
        chartRef.current = null;
      }
    };
  }, [historyData, theme, chartType, activeStrategyId, fundamentals, showTargets, showVolume, showSr, showPatterns]);

  // Format Large Currency in Crores
  const formatCr = (val: unknown) => {
    const n = Number(val);
    if (isNaN(n) || n === 0 || n === null || n === undefined) return '—';
    // Values from API are already in Cr (e.g. 727 = ₹727 Cr)
    return `₹ ${n.toLocaleString('en-IN', { maximumFractionDigits: 1 })} Cr`;
  };

  const formatMarketCap = (val: unknown) => {
    const n = Number(val);
    if (!Number.isFinite(n) || n <= 0) return '—';
    // Some providers return market cap in rupees while historical financial fields use crores.
    const crores = n > 10_000_000 ? n / 10_000_000 : n;
    return `₹ ${crores.toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr`;
  };

  const formatPct = (val: unknown) => {
    const n = Number(val);
    if (isNaN(n)) return '—';
    // Backend returns values as percentages already (e.g. 23.8 for 23.8%)
    return `${n.toFixed(1)}%`;
  };

  // Compile and Download Standalone HTML Terminal File
  const downloadStandaloneTerminal = () => {
    if (!fundamentals || historyData.length === 0) return;

    const stockTitle = `${symbol} Charting Terminal`;
    const jsonData = JSON.stringify({
      symbol,
      fundamentals,
      history: historyData,
      activeStrategyId
    });

    const standaloneHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${stockTitle} | MarketBeacon Pro</title>
  <!-- Tailwind CSS CDN -->
  <script src="https://cdn.tailwindcss.com"></script>
  <!-- Lightweight Charts CDN -->
  <script src="https://unpkg.com/lightweight-charts/dist/lightweight-charts.standalone.production.js"></script>
  <!-- Lucide Icons CDN -->
  <script src="https://unpkg.com/lucide@latest"></script>
  <style>
    body {
      background-color: #0f172a;
      color: #f8fafc;
      font-family: ui-sans-serif, system-ui, sans-serif;
    }
    .neon-border {
      box-shadow: 0 0 15px rgba(59, 130, 246, 0.1);
    }
  </style>
</head>
<body class="min-h-screen flex flex-col">

  <!-- Header -->
  <header class="border-b border-[var(--border-primary)] bg-[var(--bg-secondary)]/50 backdrop-blur-md px-6 py-4 flex justify-between items-center">
    <div class="flex items-center gap-3">
      <div class="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-500">
        <i data-lucide="activity" class="h-6 w-6"></i>
      </div>
      <div>
        <p class="text-caption text-[var(--text-tertiary)] uppercase tracking-wider">Standalone Portable Instance</p>
      </div>
    </div>
    
    <div class="flex items-center gap-4">
      <div class="px-3 py-1.5 rounded-xl bg-[var(--bg-tertiary)] border border-[var(--border-secondary)] text-xs font-bold tracking-wider text-[var(--text-secondary)]">
        ACTIVE SYMBOL: <span class="text-blue-400 font-bold">${symbol}</span>
      </div>
    </div>
  </header>

  <main class="flex-1 p-6 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-4 gap-6">
    
    <!-- Left Panel: Fundamentals -->
    <section class="lg:col-span-1 space-y-6">
      <div class="bg-[var(--bg-secondary)]/60 border border-[var(--border-primary)] p-5 rounded-3xl space-y-4 shadow-sm neon-border">
        <div class="flex justify-between items-center border-b border-[var(--border-primary)] pb-3">
          <span class="text-sm font-bold text-[var(--text-secondary)] uppercase tracking-wider">Fundamentals</span>
          <span class="px-2.5 py-0.5 rounded-full text-caption tracking-wider bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 uppercase">
            \${fundamentals.audit?.universe || 'WATCHLIST'}
          </span>
        </div>
        
        <div class="space-y-4">
          <div>
            <span class="text-xs text-[var(--text-tertiary)] uppercase font-bold tracking-wider">Price</span>
            <div class="flex items-baseline gap-2">
              <span class="text-2xl font-bold text-[var(--text-primary)] italic">₹ \${Number(fundamentals.price).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
              <span class="text-xs font-bold \${fundamentals.change >= 0 ? 'text-emerald-500' : 'text-rose-500'}">
                \${fundamentals.change >= 0 ? '+' : ''}\${Number(fundamentals.change).toFixed(2)}%
              </span>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-4 border-t border-[var(--border-primary)] pt-3">
            <div>
              <span class="text-xs text-[var(--text-tertiary)] uppercase font-bold tracking-wider">Audit Score</span>
              <p class="text-lg font-bold text-blue-400 italic">\${fundamentals.audit?.score}/100</p>
            </div>
            <div>
              <span class="text-xs text-[var(--text-tertiary)] uppercase font-bold tracking-wider">PE Ratio</span>
              <p class="text-lg font-bold text-[var(--text-secondary)] italic">\${Number(fundamentals.peRatio || 0).toFixed(1)}</p>
            </div>
          </div>

          <div class="space-y-2 border-t border-[var(--border-primary)] pt-3">
            <div class="flex justify-between text-xs">
              <span class="text-[var(--text-tertiary)]">Market Cap:</span>
              <span class="font-bold text-[var(--text-secondary)]">\${formatCr(fundamentals.marketCap)}</span>
            </div>
            <div class="flex justify-between text-xs">
              <span class="text-[var(--text-tertiary)]">ROE:</span>
              <span class="font-bold text-[var(--text-secondary)]">\${formatPct(fundamentals.returnOnEquity)}</span>
            </div>
            <div class="flex justify-between text-xs">
              <span class="text-[var(--text-tertiary)]">ROCE:</span>
              <span class="font-bold text-[var(--text-secondary)]">\${formatPct(fundamentals.roce)}</span>
            </div>
            <div class="flex justify-between text-xs">
              <span class="text-[var(--text-tertiary)]">Net Debt/Equity:</span>
              <span class="font-bold text-[var(--text-secondary)]">\${Number(fundamentals.netDebtToEquity || 0).toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Strategy Confidence Profile -->
      <div id="confidence-card" class="bg-[var(--bg-secondary)]/60 border border-[var(--border-primary)] p-5 rounded-3xl space-y-4 shadow-sm neon-border hidden">
        <div class="flex justify-between items-center border-b border-[var(--border-primary)] pb-3">
          <span class="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider">Strategy Confidence</span>
          <span id="conf-badge" class="px-2 py-0.5 rounded-full text-caption border bg-emerald-500/10 border-emerald-500/20 text-emerald-400">
            SETUP ZONE
          </span>
        </div>
        
        <!-- SVG Gauge -->
        <div class="flex flex-col items-center py-2">
          <svg viewBox="0 0 100 55" class="w-32 h-16">
            <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#1e293b" stroke-width="8" stroke-linecap="round" />
            <path id="conf-gauge-fill" d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="url(#confGrad)" stroke-width="8" stroke-linecap="round" stroke-dasharray="125" stroke-dashoffset="125" />
            <defs>
              <linearGradient id="confGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stop-color="#ef4444" />
                <stop offset="50%" stop-color="#f59e0b" />
                <stop offset="100%" stop-color="#10b981" />
              </linearGradient>
            </defs>
            <text id="conf-gauge-text" x="50" y="45" text-anchor="middle" class="text-lg font-bold fill-white">0%</text>
          </svg>
          <span id="conf-level-text" class="text-caption text-[var(--text-tertiary)] mt-2">MODERATE CONFIDENCE</span>
        </div>

        <!-- Progress bar visual range -->
        <div class="space-y-4 pt-2 border-t border-[var(--border-primary)]">
          <div class="relative pt-4 pb-2">
            <div class="h-1.5 w-full bg-[var(--bg-tertiary)] rounded-full relative">
              <div id="conf-accumulation-bar" class="absolute h-full bg-emerald-500/30 rounded-full" style="left: 0%; right: 100%;"></div>
            </div>
            
            <!-- Pins -->
            <div id="conf-price-pin" class="absolute -top-3 flex flex-col items-center transition-all duration-300" style="left: 50%; transform: translateX(-50%);">
              <div id="conf-price-val" class="px-1 py-0.2 rounded bg-blue-600 text-caption text-[var(--text-primary)]">₹0</div>
              <div class="w-1.5 h-1.5 rounded-full bg-[var(--bg-primary)] border border-blue-600 mt-0.5"></div>
            </div>
          </div>
          
          <div class="flex justify-between text-caption text-[var(--text-muted)] uppercase tracking-wider">
            <span id="conf-floor-lbl">FLOOR: ₹0</span>
            <span id="conf-entry-lbl">Setup Lvl: ₹0</span>
          </div>
        </div>
      </div>
    </section>

    <!-- Right Panel: Interactive Chart -->
    <section class="lg:col-span-3 space-y-6">
      <div class="bg-[var(--bg-secondary)]/60 border border-[var(--border-primary)] p-5 rounded-3xl space-y-4 shadow-sm neon-border">
        <div class="flex justify-between items-center">
          <div class="flex items-center gap-3">
            <h2 class="text-sm font-black text-[var(--text-secondary)] uppercase tracking-wider">\${symbol} Interactive Chart</h2>
          </div>
          <div class="flex rounded-xl bg-[var(--bg-primary)] p-1 border border-[var(--border-primary)]/80">
            <button id="btn-candles" class="px-3 py-1 rounded-lg text-xs font-bold transition-all text-[var(--text-primary)] bg-[var(--bg-tertiary)]">Candles</button>
            <button id="btn-line" class="px-3 py-1 rounded-lg text-xs font-bold transition-all text-[var(--text-tertiary)]">Line</button>
          </div>
        </div>
        
        <!-- Chart Canvas -->
        <div id="chart" class="w-full rounded-2xl overflow-hidden border border-[var(--border-primary)]/60 bg-[var(--bg-primary)]"></div>
      </div>
    </section>
    
  </main>

  <!-- Footer -->
  <footer class="border-t border-[var(--border-primary)] bg-[var(--bg-primary)]/80 py-4 text-center text-xs text-[var(--text-muted)] uppercase tracking-wider">
    Generated via MarketBeacon Pro • Institutional Research Suite
  </footer>

  <script>
    // Initialize icons
    lucide.createIcons();

    // Data injected from app
    const data = ${jsonData};

    // TradingView Chart implementation
    const chartElement = document.getElementById('chart');
    const chart = LightweightCharts.createChart(chartElement, {
      width: chartElement.clientWidth,
      height: 480,
      layout: {
        background: { type: LightweightCharts.ColorType.Solid, color: '#090d16' },
        textColor: '#94a3b8',
      },
      grid: {
        vertLines: { color: 'rgba(30, 41, 59, 0.4)' },
        horzLines: { color: 'rgba(30, 41, 59, 0.4)' },
      },
      crosshair: {
        mode: 1,
        vertLine: { color: '#475569', width: 1, style: 3 },
        horzLine: { color: '#475569', width: 1, style: 3 },
      },
      timeScale: { borderColor: '#1e293b', timeVisible: true },
      rightPriceScale: { borderColor: '#1e293b' }
    });

    const sortedHistory = [...data.history].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

    const formattedQuotes = sortedHistory.map(q => ({
      time: q.time,
      open: parseFloat(q.open),
      high: parseFloat(q.high),
      low: parseFloat(q.low),
      close: parseFloat(q.close),
    }));

    const formattedVolumes = sortedHistory.map(q => ({
      time: q.time,
      value: parseFloat(q.volume || 0),
      color: parseFloat(q.close) >= parseFloat(q.open) ? 'rgba(16, 185, 129, 0.3)' : 'rgba(239, 68, 68, 0.3)',
    }));

    let currentSeries = chart.addSeries(LightweightCharts.CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#ef4444',
      borderUpColor: '#10b981',
      borderDownColor: '#ef4444',
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    });
    currentSeries.setData(formattedQuotes);

    // Render static price lines for active strategy
    const activeStrat = data.fundamentals.strategies[data.activeStrategyId];

    function drawStrategyLines(series) {
      if (!activeStrat) return;

      const targetVal = activeStrat.target ? Number(activeStrat.target) : null;
      const entryVal = activeStrat.entryPrice ? Number(activeStrat.entryPrice) : null;
      if (targetVal || entryVal) {
        series.applyOptions({
          autoscaleInfoProvider: (original) => {
            const res = original();
            if (res && res.priceRange) {
              let min = res.priceRange.minValue;
              let max = res.priceRange.maxValue;
              if (entryVal && entryVal > 0) min = Math.min(min, entryVal * 0.96);
              if (targetVal && targetVal > 0) max = Math.max(max, targetVal * 1.04);
              return {
                priceRange: {
                  minValue: min,
                  maxValue: max,
                },
              };
            }
            return res;
          }
        });
      }

      if (activeStrat.entryPrice) {
        series.createPriceLine({
          price: Number(activeStrat.entryPrice),
          color: '#10b981',
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: 'Tranche ' + (activeStrat.tranche || 'A') + ': ₹' + activeStrat.entryPrice
        });
      }
      
      // Target Price Line (Model Ref)
      if (activeStrat.target) {
        series.createPriceLine({
          price: Number(activeStrat.target),
          color: '#3b82f6',
          lineWidth: 2,
          lineStyle: 2,
          axisLabelVisible: true,
          title: 'Target / Model Ref: ₹' + activeStrat.target
        });
      }
      
      if (activeStrat.abcd) {
        Object.entries(activeStrat.abcd).forEach(([key, val]) => {
          if (val && val.price) {
            const p = Number(val.price);
            if (p !== Number(activeStrat.entryPrice) && p !== Number(activeStrat.target)) {
              series.createPriceLine({
                price: p,
                color: 'rgba(71, 85, 105, 0.5)',
                lineWidth: 1,
                lineStyle: 3,
                axisLabelVisible: true,
                title: 'Tranche ' + key.toUpperCase() + ': ₹' + p
              });
            }
          }
        });
      }
      // Accumulation Band (Shaded)
      if (activeStrat.entryPrice) {
        const entry = Number(activeStrat.entryPrice);
        let bottomLimit = entry;
        if (activeStrat.abcd) {
          const prices = Object.values(activeStrat.abcd)
            .map(v => Number(v && v.price))
            .filter(p => !isNaN(p) && p > 0);
          if (prices.length > 0) {
            bottomLimit = Math.min(...prices);
          }
        }
        if (bottomLimit === entry) {
          bottomLimit = entry * 0.9;
        }
        if (entry > bottomLimit) {
          const steps = 10;
          const stepSize = (entry - bottomLimit) / steps;
          for (let i = 0; i <= steps; i++) {
            const p = bottomLimit + (i * stepSize);
            series.createPriceLine({
              price: p,
              color: 'rgba(16, 185, 129, 0.04)',
              lineWidth: 1,
              lineStyle: 0,
              axisLabelVisible: false,
              title: i === Math.floor(steps / 2) ? 'ACCUMULATION ZONE (SAFE VALUE BAND)' : ''
            });
          }
        }
      }
    }

    drawStrategyLines(currentSeries);

    // Update Confidence Card UI
    const confidenceCard = document.getElementById('confidence-card');
    if (activeStrat && confidenceCard) {
      confidenceCard.classList.remove('hidden');
      const price = Number(data.fundamentals.price);
      const entry = Number(activeStrat.entryPrice || 0);
      const target = Number(activeStrat.target || 0);
      const isBuy = !!activeStrat.isBuyZone;
      const auditScore = Number(data.fundamentals.audit?.score || 50);
      
      let score = 50;
      if (isBuy) score += 20;
      if (entry && target) {
        if (price <= entry) {
          score += 15;
          if (activeStrat.abcd) {
            const prices = Object.values(activeStrat.abcd)
              .map(v => Number(v && v.price))
              .filter(p => !isNaN(p) && p > 0);
            if (prices.length > 0) {
              const bottom = Math.min(...prices);
              if (price >= bottom && entry > bottom) {
                const depthPct = (entry - price) / (entry - bottom);
                score += Math.round(depthPct * 10);
              }
            }
          }
        } else if (price < target) {
          const progress = (price - entry) / (target - entry);
          score += Math.round((1 - progress) * 10);
        } else {
          score -= 20;
        }
      }
      score += Math.round((auditScore / 100) * 10);
      const roce = Number(data.fundamentals.roce || 0);
      const netDebt = Number(data.fundamentals.netDebtToEquity || 0);
      if (roce > 0.20) score += 5;
      if (netDebt < 0.5) score += 5;
      score = Math.max(0, Math.min(100, score));
      
      let level = 'MODERATE';
      let badgeText = isBuy ? 'SETUP ZONE' : 'HOLD';
      let badgeClass = isBuy ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-[var(--bg-tertiary)] border-[var(--border-secondary)] text-[var(--text-muted)]';
      
      if (score >= 85) level = 'HIGH CONVICTION / INSTITUTIONAL GRADE';
      else if (score >= 70) level = 'SAFE ACCUMULATION';
      else if (score >= 45) level = 'HOLD / MONITOR';
      else level = 'HIGH RISK / TAKE PROFIT';
      
      document.getElementById('conf-gauge-text').textContent = score + '%';
      const offset = 125 - (125 * score) / 100;
      document.getElementById('conf-gauge-fill').setAttribute('stroke-dashoffset', offset);
      document.getElementById('conf-level-text').textContent = level;
      
      const badge = document.getElementById('conf-badge');
      badge.textContent = badgeText;
      badge.className = 'px-2 py-0.5 rounded-full text-caption border ' + badgeClass;
      
      // Update confidence bar ranges
      let bottom = entry;
      if (activeStrat.abcd) {
        const prices = Object.values(activeStrat.abcd)
          .map(v => Number(v && v.price))
          .filter(p => !isNaN(p) && p > 0);
        if (prices.length > 0) {
          bottom = Math.min(...prices);
        }
      }
      if (bottom === entry) {
        bottom = entry * 0.9;
      }
      
      const rangeMin = bottom * 0.95;
      const rangeMax = target * 1.05;
      const totalRange = rangeMax - rangeMin;
      const getPct = (val) => Math.max(0, Math.min(100, ((val - rangeMin) / totalRange) * 100));
      
      const currentPct = getPct(price);
      const entryPct = getPct(entry);
      const targetPct = getPct(target);
      const bottomPct = getPct(bottom);
      
      document.getElementById('conf-accumulation-bar').style.left = bottomPct + '%';
      document.getElementById('conf-accumulation-bar').style.right = (100 - entryPct) + '%';
      
      document.getElementById('conf-price-pin').style.left = currentPct + '%';
      document.getElementById('conf-price-val').textContent = '₹' + Math.round(price);
      
      document.getElementById('conf-floor-lbl').textContent = 'FLOOR: ₹' + Math.round(bottom);
      document.getElementById('conf-entry-lbl').textContent = 'Setup Lvl: ₹' + Math.round(entry);
    }

    const volumeSeries = chart.addSeries(LightweightCharts.HistogramSeries, {
      priceFormat: { type: 'volume' },
      priceScaleId: ''
    });
    volumeSeries.priceScale().applyOptions({
      scaleMargins: { top: 0.8, bottom: 0 }
    });
    volumeSeries.setData(formattedVolumes);

    chart.timeScale().fitContent();

    // Resize handling
    window.addEventListener('resize', () => {
      chart.applyOptions({ width: chartElement.clientWidth });
    });

    // Chart type toggles
    const btnCandles = document.getElementById('btn-candles');
    const btnLine = document.getElementById('btn-line');

    btnCandles.addEventListener('click', () => {
      chart.removeSeries(currentSeries);
      currentSeries = chart.addSeries(LightweightCharts.CandlestickSeries, {
        upColor: '#10b981', downColor: '#ef4444',
        borderUpColor: '#10b981', borderDownColor: '#ef4444',
        wickUpColor: '#10b981', wickDownColor: '#ef4444',
      });
      currentSeries.setData(formattedQuotes);
      
      // re-draw lines
      drawStrategyLines(currentSeries);

      btnCandles.classList.add('bg-[var(--bg-tertiary)]', 'text-[var(--text-primary)]');
      btnCandles.classList.remove('text-[var(--text-tertiary)]');
      btnLine.classList.remove('bg-[var(--bg-tertiary)]', 'text-[var(--text-primary)]');
      btnLine.classList.add('text-[var(--text-tertiary)]');
    });

    btnLine.addEventListener('click', () => {
      chart.removeSeries(currentSeries);
      currentSeries = chart.addSeries(LightweightCharts.LineSeries, {
        color: '#3b82f6', lineWidth: 2
      });
      currentSeries.setData(formattedQuotes.map(q => ({ time: q.time, value: q.close })));
      
      // re-draw lines
      drawStrategyLines(currentSeries);

      btnLine.classList.add('bg-[var(--bg-tertiary)]', 'text-[var(--text-primary)]');
      btnLine.classList.remove('text-[var(--text-tertiary)]');
      btnCandles.classList.remove('bg-[var(--bg-tertiary)]', 'text-[var(--text-primary)]');
      btnCandles.classList.add('text-[var(--text-tertiary)]');
    });
  </script>
</body>
</html>`;

    const blob = new Blob([standaloneHtml], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `marketbeacon-${symbol.toLowerCase()}-terminal.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Get currently selected strategy object
  const activeStrategy = fundamentals?.strategies?.[activeStrategyId || ''];

  const getConfidenceInfo = () => {
    if (!fundamentals || !activeStrategy) return { score: 50, level: 'MODERATE', color: 'text-amber-500', bg: 'bg-amber-500/10' };
    
    const price = Number(fundamentals.price);
    const entry = Number(activeStrategy.entryPrice);
    const target = Number(activeStrategy.target);
    const isBuy = !!activeStrategy.isBuyZone;
    const auditScore = Number(fundamentals.audit?.score || 50);
    
    let score = 50; // Base score
    
    // 1. Setup zone bonus
    if (isBuy) {
      score += 20;
    }
    
    // 2. Proximity to Entry and Target
    if (entry && target) {
      if (price <= entry) {
        score += 15;
        if (activeStrategy.abcd) {
          const prices = Object.values(activeStrategy.abcd)
            .map(v => Number(v?.price))
            .filter(p => !isNaN(p) && p > 0);
          if (prices.length > 0) {
            const bottom = Math.min(...prices);
            if (price >= bottom && entry > bottom) {
              const depthPct = (entry - price) / (entry - bottom);
              score += Math.round(depthPct * 10);
            }
          }
        }
      } else if (price < target) {
        const progress = (price - entry) / (target - entry);
        score += Math.round((1 - progress) * 10);
      } else {
        score -= 20;
      }
    }
    
    // 3. Audit score bonus
    score += Math.round((auditScore / 100) * 10);
    
    // 4. Quality checks
    const roce = Number(fundamentals.roce || 0);
    const netDebt = Number(fundamentals.netDebtToEquity || 0);
    
    if (roce > 0.20) score += 5;
    if (netDebt < 0.5) score += 5;
    
    score = Math.max(0, Math.min(100, score));
    
    let level = 'MODERATE';
    let color = 'text-amber-500';
    let bg = 'bg-amber-500/10';
    
    if (score >= 85) {
      level = 'HIGH CONVICTION / INSTITUTIONAL GRADE';
      color = 'text-emerald-500';
      bg = 'bg-emerald-500/10';
    } else if (score >= 70) {
      level = 'SAFE ACCUMULATION';
      color = 'text-teal-500';
      bg = 'bg-teal-500/10';
    } else if (score >= 45) {
      level = 'HOLD / MONITOR';
      color = 'text-amber-500';
      bg = 'bg-amber-500/10';
    } else {
      level = 'HIGH RISK / TAKE PROFIT';
      color = 'text-rose-500';
      bg = 'bg-rose-500/10';
    }
    
    return { score, level, color, bg };
  };

  const getStorytellingText = () => {
    if (!activeStrategy) return '';
    const displayName = STRATEGY_NAMES[activeStrategyId || ''] || activeStrategyId;
    const entry = Math.round(Number(activeStrategy.entryPrice || 0));
    
    switch (activeStrategyId) {
      case 'BOLLINGER':
        return `${symbol} crossed below its lower Bollinger Band at ₹${entry}, triggering a momentum exhaust rebound setup. 1H RSI is oversold. Accumulation setup range is active up to ₹${entry}.`;
      case 'ENVELOPE_LONG':
        return `${symbol} is trading within the extreme lower bounds of its 200 EMA envelope channel. Long-term accumulation is active in the optimal green corridor under ₹${entry}.`;
      case '52W_HIGH_LOW':
        return `${symbol} has entered a key consolidation range near its 52-week parameters. A technical breakout trigger is set at ₹${entry}.`;
      default:
        return `${symbol} has matched all technical qualifiers for the ${displayName} strategy. A technical entry zone is currently active at ₹${entry}.`;
    }
  };

  const getActiveBuyStrategyName = (): string => {
    if (!fundamentals || !fundamentals.strategies) return '';
    
    const isAuthorized = (stratId: string) => {
      const config = STRATEGIES.find(s => s.id === stratId || (s.id === 'RHS_ABCD' && stratId === 'REVERSE_HEAD_SHOULDERS') || (s.id === 'REVERSE_HEAD_SHOULDERS' && stratId === 'RHS_ABCD'));
      // A live buy-zone signal is always authorized — basket membership only tags/prioritizes
      // strategies, it never hides a valid signal (backend runs all strategies, basket = 'ALL').
      return (config?.baskets.includes(selectedBasket) ?? true) || fundamentals?.strategies?.[stratId]?.isBuyZone;
    };

    if (activeStrategyId && fundamentals.strategies[activeStrategyId]?.isBuyZone && isAuthorized(activeStrategyId)) {
      return STRATEGY_NAMES[activeStrategyId] || activeStrategyId;
    }
    
    const buyStratId = Object.keys(fundamentals.strategies).find(
      key => fundamentals.strategies[key]?.isBuyZone && isAuthorized(key)
    );
    
    if (buyStratId) {
      return STRATEGY_NAMES[buyStratId] || buyStratId;
    }
    
    return '';
  };

  const activeBuyStrategy = getActiveBuyStrategyName();

  const confidence = getConfidenceInfo();

  // Pre-calculate values for confidence profile range slider
  let rangeInfo = { bottom: 0, bottomPct: 0, entryPct: 0, targetPct: 0, currentPct: 0 };
  if (fundamentals && activeStrategy) {
    const price = Number(fundamentals.price);
    const entry = Number(activeStrategy.entryPrice || 0);
    const target = Number(activeStrategy.target || 0);
    
    let bottom = entry;
    if (activeStrategy.abcd) {
      const prices = Object.values(activeStrategy.abcd)
        .map(v => Number(v?.price))
        .filter(p => !isNaN(p) && p > 0);
      if (prices.length > 0) {
        bottom = Math.min(...prices);
      }
    }
    if (bottom === entry) {
      bottom = entry * 0.9;
    }
    
    const rangeMin = bottom * 0.95;
    const rangeMax = target * 1.05;
    const totalRange = rangeMax - rangeMin;
    
    const getPct = (val: number) => {
      return Math.max(0, Math.min(100, ((val - rangeMin) / totalRange) * 100));
    };
    
    rangeInfo = {
      bottom,
      bottomPct: getPct(bottom),
      entryPct: getPct(entry),
      targetPct: getPct(target),
      currentPct: getPct(price)
    };
  }

  // renderConfidenceProfile was unused and deleted to satisfy TS compiler

  return (
    <div className={`min-h-screen flex flex-col font-sans transition-colors duration-200 ${
      'bg-[var(--bg-primary)] text-[var(--text-primary)]'
    }`}>
      


      <div className="px-6 pt-4">
        <Breadcrumbs items={[
          { label: 'Charts Terminal', href: '/charts' },
          ...(symbol ? [{ label: symbol }] : [{ label: 'Select Stock' }])
        ]} />
      </div>

      <section className="charts-command relative mx-4 mt-4 overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-950 p-6 text-white md:mx-6 md:p-9">
        <div className="charts-command-grid absolute inset-0 pointer-events-none" />
        <div className="relative grid gap-7 lg:grid-cols-[1.2fr_.8fr] lg:items-end">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-blue-400/25 bg-blue-400/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[.18em] text-blue-300"><BarChart3 className="h-3.5 w-3.5"/>Price validation workspace</span>
            <h1 className="mt-4 max-w-3xl text-2xl font-black tracking-tight md:text-4xl">Charts & entry levels</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300 md:text-base">Choose a stock and strategy to review price, support, resistance and volume.</p>
            <div className="mt-6 flex flex-wrap gap-2 text-xs text-slate-400"><span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">1 · Choose stock</span><span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">2 · Select overlay</span><span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">3 · Validate and record</span></div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900/85 p-5">
            <p className="text-[10px] font-black uppercase tracking-[.2em] text-slate-500">Selected stock</p>
            <div className="mt-3 flex items-end justify-between gap-4"><div><p className="text-3xl font-black">{symbol}</p><p className="mt-1 text-xs text-slate-400">{selectedBasket.replace(' Basket','')} universe</p></div>{fundamentals?.price ? <div className="text-right"><p className="text-2xl font-black tabular-nums">₹{Number(fundamentals.price).toLocaleString('en-IN')}</p><p className={`text-xs font-bold ${Number(fundamentals.change)>=0?'text-emerald-300':'text-rose-300'}`}>{Number(fundamentals.change)>=0?'+':''}{Number(fundamentals.change).toFixed(2)}%</p></div>:<RefreshCw className="h-5 w-5 animate-spin text-blue-300"/>}</div>
            <p className="mt-4 border-t border-slate-800 pt-3 text-xs leading-5 text-slate-400">Chart overlays are research aids. Confirm data freshness and decide your own risk limits.</p>
          </div>
        </div>
      </section>

      {/* Main Header */}
      <header className={`border-b px-6 py-4 flex flex-col md:flex-row justify-between items-center gap-4 ${
        'bg-[var(--bg-secondary)]/60 border-[var(--border-primary)]/80'
      }`}>
        <div className="flex items-center gap-3">
          {returnPath !== '/' && (
            <button
              onClick={() => navigate(returnPath)}
              className="p-2.5 rounded-xl bg-[var(--bg-primary)] border border-[var(--border-primary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:border-blue-500/30 transition-all active:scale-95"
              title={`Back to previous page`}
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-500">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <h2 className={`text-lg font-black tracking-tight flex items-center gap-1.5 ${
                'text-[var(--text-primary)]'
              }`}>
                Configure chart
              </h2>
              <p className="text-xs font-semibold text-[var(--text-muted)]">Choose a universe, stock, and display mode.</p>
            </div>
          </div>
        </div>

        {/* Search & Toolbar */}
        <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
          {/* Basket & Asset Selectors */}
          <div className="flex flex-row flex-wrap items-center gap-2 w-full sm:w-auto">
            {/* Basket Selector */}
            <div className={`flex items-center rounded-2xl border px-3 py-2 transition-all ${
              'bg-[var(--bg-primary)] border-[var(--border-primary)] focus-within:border-blue-500/50'
            }`}>
              <span className="text-caption uppercase text-[var(--text-tertiary)] mr-1.5 tracking-wider">Basket:</span>
              <select
                value={selectedBasket}
                onChange={(e) => handleBasketChange(e.target.value)}
                className="bg-transparent border-none text-xs font-bold outline-none cursor-pointer pr-1 text-[var(--text-secondary)] focus:text-[var(--text-primary)]"
              >
                <option value="Elite Basket" className={'bg-[#0f172a]'}>Elite</option>
                <option value="Quality Basket" className={'bg-[#0f172a]'}>Quality</option>
                <option value="Growth Basket" className={'bg-[#0f172a]'}>Growth</option>
                <option value="Fallen Value Basket" className={'bg-[#0f172a]'}>Fallen Value</option>
              </select>
            </div>

            {/* Asset Selector */}
            <div className={`flex items-center rounded-2xl border px-3 py-2 transition-all ${
              'bg-[var(--bg-primary)] border-[var(--border-primary)] focus-within:border-blue-500/50'
            }`}>
              <span className="text-caption uppercase text-[var(--text-tertiary)] mr-1.5 tracking-wider">Stock:</span>
              <select
                value={symbol}
                onChange={(e) => setSymbol(e.target.value)}
                className="bg-transparent border-none text-xs font-bold outline-none cursor-pointer pr-1 text-[var(--text-secondary)] focus:text-[var(--text-primary)] w-24"
              >
                {(BASKETS[selectedBasket] || []).map((stockSymbol) => (
                  <option key={stockSymbol} value={stockSymbol} className={'bg-[#0f172a]'}>
                    {stockSymbol}
                  </option>
                ))}
              </select>
            </div>
            {/* Buy: researched stock → journal / portfolio */}
            <BuyTriggerButton
              prefill={{
                symbol,
                currentPrice: historyData.length > 0 ? [...historyData].sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime())[historyData.length - 1]?.close : undefined,
                strategy: activeStrategyId || undefined,
              }}
            />
          </div>

          {/* Active Strategy Badge */}
          {activeBuyStrategy && (
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-caption animate-pulse">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
              <span>SETUP: {activeBuyStrategy}</span>
            </div>
          )}

          {/* Autocomplete Search input */}
          <div data-tour="chart-search" className="relative w-full sm:w-64" ref={dropdownRef}>
            <div className={`flex items-center rounded-2xl border px-3.5 py-2 transition-all ${
              'bg-[var(--bg-primary)] border-[var(--border-primary)] focus-within:border-blue-500/50'
            }`}>
              <Search className="h-4 w-4 text-[var(--text-tertiary)] mr-2.5" />
              <input
                type="text"
                placeholder="Search symbol (e.g. INFY, RELIANCE)..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowDropdown(true);
                }}
                onFocus={() => setShowDropdown(true)}
                className="bg-transparent border-none text-xs font-bold w-full outline-none placeholder-slate-500"
              />
            </div>

            {/* Dropdown Results */}
            {showDropdown && searchResults.length > 0 && (
              <div className={`absolute left-0 right-0 mt-2 z-[100] rounded-2xl border shadow-xl max-h-[50vh] overflow-y-auto p-1.5 ${
                'bg-[var(--bg-secondary)] border-[var(--border-primary)]'
              }`}>
                {searchResults.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      setSymbol(item.symbol);
                      setSearchQuery('');
                      setShowDropdown(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors ${
                      'hover:bg-[var(--bg-tertiary)]'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-bold tracking-wide text-[var(--text-secondary)]">{item.symbol}</span>
                      <div className="flex gap-1.5 mt-0.5">
                        {(item.baskets || []).map((b, idx) => (
                          <span key={idx} className="text-caption px-1.5 py-0.2 bg-blue-500/5 text-blue-400 border border-blue-500/10 rounded">
                            {b.replace(' Basket', '')}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-bold block">₹ {item.price.toLocaleString('en-IN')}</span>
                      <span className={`text-xs font-bold ${item.change >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                        {item.change >= 0 ? '+' : ''}{item.change.toFixed(2)}%
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 w-full sm:w-auto">
            {/* Back to Terminal */}
            <Link
              to="/alpha-hub"
              className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl border font-extrabold text-xs tracking-wider uppercase transition-all ${
                'bg-[var(--bg-primary)] border-[var(--border-primary)] text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span>Alpha Hub</span>
            </Link>

            {/* Standalone Download */}
            <button
              onClick={downloadStandaloneTerminal}
              title="Download this interactive chart for offline review"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-[var(--text-primary)] font-extrabold text-xs tracking-wider uppercase shadow-lg shadow-blue-500/20 transition-all"
            >
              <Download className="h-4 w-4" />
              <span>Download chart</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Area */}
      <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto space-y-6">
        
        {/* Top Part: Chart Canvas (Full Width) */}
        <section className="w-full">
          {/* Interactive Chart Card */}
          <div className={`p-5 rounded-3xl border flex flex-col ${
            'bg-[var(--bg-secondary)]/40 border-[var(--border-primary)]'
          }`}>
            {/* Chart Toolbar */}
            <div className="flex justify-between items-center mb-4">
              <div className="flex items-center gap-2">
                <span className={`text-xs font-bold tracking-wider uppercase ${
                  'text-[var(--text-tertiary)]'
                }`}>{symbol} price chart</span>
                {chartLoading && <RefreshCw className="h-3.5 w-3.5 animate-spin text-blue-500" />}
              </div>
              
              {/* Candles vs Line toggles */}
              <div className={`flex rounded-xl p-0.5 border ${
                'bg-[var(--bg-primary)] border-[var(--border-primary)]/80'
              }`}>
                <button
                  onClick={() => setChartType('candles')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    chartType === 'candles'
                      ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-tertiary)]'
                  }`}
                >
                  Candles
                </button>
                <button
                  onClick={() => setChartType('line')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    chartType === 'line'
                      ? 'bg-[var(--bg-tertiary)] text-[var(--text-primary)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-tertiary)]'
                  }`}
                >
                  Line
                </button>
              </div>
            </div>

            {/* Interactive Chart Canvas Container */}
            <div 
              ref={chartContainerRef} 
              className={`w-full rounded-2xl overflow-hidden border ${
                'border-[var(--border-primary)]/60 bg-[var(--bg-primary)]'
              }`}
              style={{ minHeight: '520px' }}
            >
              {historyData.length === 0 && !chartLoading && (
                <div className="flex flex-col items-center justify-center h-[520px] text-[var(--text-muted)]">
                  <Info className="h-8 w-8 mb-2 text-slate-600" />
                  <p className="text-caption">No Historical Quotes Available</p>
                </div>
              )}
            </div>

            {/* Overlays Toggle and Legend Panel */}
            <div className={`mt-4 p-4 rounded-2xl border flex flex-col md:flex-row justify-between items-center gap-4 ${
              'bg-[var(--bg-primary)]/60 border-[var(--border-primary)]/80'
            }`}>
              {/* Toggles */}
              <div className="flex flex-wrap gap-4 items-center">
                <span className="text-caption text-[var(--text-muted)]">Overlays:</span>
                <label className="flex items-center gap-1.5 cursor-pointer select-none text-xs font-bold">
                  <input 
                    type="checkbox" 
                    checked={showTargets} 
                    onChange={(e) => setShowTargets(e.target.checked)}
                    className="rounded border-[var(--border-primary)] bg-[var(--bg-primary)] text-blue-600 focus:ring-blue-500/20"
                  />
                  <span>Targets</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none text-xs font-bold">
                  <input 
                    type="checkbox" 
                    checked={showVolume} 
                    onChange={(e) => setShowVolume(e.target.checked)}
                    className="rounded border-[var(--border-primary)] bg-[var(--bg-primary)] text-blue-600 focus:ring-blue-500/20"
                  />
                  <span>Volume</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none text-xs font-bold">
                  <input 
                    type="checkbox" 
                    checked={showSr} 
                    onChange={(e) => setShowSr(e.target.checked)}
                    className="rounded border-[var(--border-primary)] bg-[var(--bg-primary)] text-blue-600 focus:ring-blue-500/20"
                  />
                  <span>S&R</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer select-none text-xs font-bold">
                  <input 
                    type="checkbox" 
                    checked={showPatterns} 
                    onChange={(e) => setShowPatterns(e.target.checked)}
                    className="rounded border-[var(--border-primary)] bg-[var(--bg-primary)] text-blue-600 focus:ring-blue-500/20"
                  />
                  <span>Patterns</span>
                </label>
              </div>

              {/* Legend */}
              <div className="flex flex-wrap gap-3.5 items-center text-xs font-extrabold uppercase tracking-wider text-[var(--text-tertiary)]">
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-0.5 bg-emerald-500" />
                  <span>Setup Level</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3.5 h-0.5 bg-blue-500" />
                  <span>Projection</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="w-3 h-2 bg-emerald-500/20 rounded" />
                  <span>Zone</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Fundamentals Panel */}
        <section className={`p-5 rounded-3xl border ${
          'bg-[var(--bg-secondary)]/40 border-[var(--border-primary)]'
        }`}>
          <div className="flex items-center gap-2 mb-4">
            <BarChart3 className="h-4 w-4 text-blue-500" />
            <span className="text-xs font-extrabold text-[var(--text-muted)] uppercase tracking-wider">Key Fundamentals</span>
            {loading && <RefreshCw className="h-3 w-3 animate-spin text-blue-500 ml-1" />}
          </div>
          {!fundamentals ? (
            <div className="text-xs text-[var(--text-muted)] text-center py-4">Loading fundamental data...</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-4">
              <div className="p-3 rounded-2xl bg-[var(--bg-primary)]/50 border border-[var(--border-primary)]/60">
                <span className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Audit Score</span>
                <span className="block text-lg font-black italic text-blue-500 mt-0.5">{fundamentals.audit?.score || '—'}/100</span>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bg-primary)]/50 border border-[var(--border-primary)]/60">
                <span className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">Market Cap</span>
                <span className="block text-lg font-black text-[var(--text-primary)] mt-0.5">{formatMarketCap(fundamentals.marketCap)}</span>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bg-primary)]/50 border border-[var(--border-primary)]/60">
                <span className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">P/E Ratio</span>
                <span className="block text-lg font-black italic text-[var(--text-primary)] mt-0.5">{Number(fundamentals.peRatio || 0).toFixed(1)}</span>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bg-primary)]/50 border border-[var(--border-primary)]/60">
                <span className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">ROE</span>
                <span className="block text-lg font-black italic text-emerald-400 mt-0.5">{formatPct(fundamentals.returnOnEquity)}</span>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bg-primary)]/50 border border-[var(--border-primary)]/60">
                <span className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">ROCE</span>
                <span className="block text-lg font-black italic text-[var(--text-primary)] mt-0.5">{formatPct(fundamentals.roce)}</span>
              </div>
              <div className="p-3 rounded-2xl bg-[var(--bg-primary)]/50 border border-[var(--border-primary)]/60">
                <span className="block text-[10px] font-bold text-[var(--text-muted)] uppercase tracking-wider">D/E Ratio</span>
                <span className="block text-lg font-black italic text-[var(--text-primary)] mt-0.5">{Number(fundamentals.netDebtToEquity || 0).toFixed(2)}</span>
              </div>
            </div>
          )}
        </section>

        {/* Bottom Part: Options, Metrics, and Analysis Grid */}
        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
           
           {/* Column 1: Strategy Selector & Key Metrics */}
           <div className="space-y-6">
              {/* Strategy Selector */}
              <div className={`p-5 rounded-3xl border ${
                'bg-[var(--bg-secondary)]/40 border-[var(--border-primary)]'
              }`}>
                <div className="flex items-center gap-2 mb-4 border-b border-[var(--border-primary)]/60 pb-3">
                  <Layers className="h-4 w-4 text-blue-500" />
                  <span className="text-xs font-extrabold text-[var(--text-muted)] uppercase tracking-wider">Strategy status</span>
                </div>

                {loading || !fundamentals || !fundamentals.strategies ? (
                  <div className="py-4 text-center text-xs text-[var(--text-muted)]">No active strategies.</div>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                    {Object.entries(fundamentals.strategies)
                      .filter(([key]) => {
                        const config = STRATEGIES.find(s => s.id === key || (s.id === 'RHS_ABCD' && key === 'REVERSE_HEAD_SHOULDERS') || (s.id === 'REVERSE_HEAD_SHOULDERS' && key === 'RHS_ABCD'));
                        // Show strategies in the selected basket, plus any live buy-zone signal —
                        // buy-zone signals are basket-independent after the backend sync fix.
                        return (config?.baskets.includes(selectedBasket) ?? true) || fundamentals?.strategies?.[key]?.isBuyZone;
                      })
                      .sort(([, a]: [string, any], [, b]: [string, any]) => Number(Boolean(b?.isBuyZone)) - Number(Boolean(a?.isBuyZone)))
                      .filter(([, value]: [string, any]) => showAllStrategies || Boolean(value?.isBuyZone))
                      .map(([key, value]: [string, any]) => {
                      const hasZone = value && typeof value === 'object';
                      const isBuy = hasZone && value.isBuyZone;
                      const displayName = STRATEGY_NAMES[key] || key;
                      
                      return (
                        <button
                          key={key}
                          onClick={() => setActiveStrategyId(key)}
                          className={`w-full flex items-center justify-between p-3 rounded-2xl text-left border transition-all ${
                            activeStrategyId === key
                              ? 'bg-blue-600/10 border-blue-500/30 text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.05)]'
                              : 'bg-[var(--bg-primary)]/40 border-slate-900 hover:border-[var(--border-primary)]'
                          }`}
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold tracking-wide block truncate max-w-[140px]">{displayName}</span>
                            {hasZone && value.tranche && (
                              <span className="text-caption text-[var(--text-muted)]">
                                Tranche {value.tranche}
                              </span>
                            )}
                          </div>
                          {isBuy ? (
                            <span className="px-2 py-0.5 rounded-full text-caption bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 uppercase tracking-wider">
                              SETUP ZONE
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-caption bg-[var(--bg-tertiary)] border border-[var(--border-secondary)] text-[var(--text-muted)] uppercase tracking-wider">
                              HOLD
                            </span>
                          )}
                        </button>
                      );
                    })}
                    {!showAllStrategies && Object.values(fundamentals.strategies).some((value: any) => !value?.isBuyZone) && <button onClick={() => setShowAllStrategies(true)} className="w-full rounded-xl border border-[var(--border-primary)] px-3 py-2.5 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)]">Show strategies without a setup</button>}
                    {showAllStrategies && <button onClick={() => setShowAllStrategies(false)} className="w-full rounded-xl border border-[var(--border-primary)] px-3 py-2.5 text-xs font-bold text-[var(--text-muted)] hover:text-[var(--text-primary)]">Show active setup only</button>}
                  </div>
                )}
              </div>

              {/* Key Metrics */}
              <div className={`p-5 rounded-3xl border ${
                'bg-[var(--bg-secondary)]/40 border-[var(--border-primary)]'
              }`}>
                {loading || !fundamentals ? (
                  <div className="space-y-4 py-12 text-center text-[var(--text-tertiary)]">
                    <RefreshCw className="h-6 w-6 animate-spin mx-auto text-blue-500" />
                    <p className="text-caption">Gathering Asset Intel...</p>
                  </div>
                ) : (
                  <div className="space-y-5">
                    {/* Symbol Information */}
                    <div className="flex justify-between items-start border-b border-[var(--border-primary)]/60 pb-4">
                      <div>
                        <h2 className="text-xl font-black italic tracking-tight">{fundamentals.symbol}</h2>
                        <p className="text-xs font-extrabold text-[var(--text-muted)] uppercase tracking-wider">{fundamentals.industry}</p>
                      </div>
                      <span className={`px-2.5 py-0.5 rounded-full text-caption ${
                        fundamentals.audit?.universe === 'INSTITUTIONAL'
                          ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                          : 'bg-amber-500/10 border border-amber-500/20 text-amber-400'
                      }`}>
                        {fundamentals.audit?.universe}
                      </span>
                    </div>

                    {/* Price Box */}
                    <div>
                      <span className="text-xs text-[var(--text-muted)] font-extrabold uppercase tracking-wider">Current Price</span>
                      <div className="flex items-baseline gap-2 mt-1">
                        <span className="text-3xl font-bold italic">₹ {Number(fundamentals.price).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
                        <span className={`text-xs font-bold ${(fundamentals.change || 0) >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {(fundamentals.change || 0) >= 0 ? '+' : ''}{Number(fundamentals.change || 0).toFixed(2)}%
                        </span>
                      </div>
                    </div>

                    {/* Audit Score Box */}
                    <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                      'bg-[var(--bg-primary)]/60 border-[var(--border-primary)]'
                    }`}>
                      <div className="space-y-0.5">
                        <span className="text-xs text-[var(--text-muted)] font-extrabold uppercase tracking-wider flex items-center gap-1">Audit Score <InfoTooltip entry={FUNDA_INFO_MAP.auditScore} size="sm" /></span>
                        <h3 className="text-2xl font-bold italic text-blue-500">{fundamentals.audit?.score}/100</h3>
                      </div>
                      <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/15 text-blue-500">
                        <ShieldCheck className="h-5 w-5" />
                      </div>
                    </div>

                    <DataFreshnessBadge lastUpdated={fundamentals.lastUpdated} size="xs" className="mt-1" />

                    {/* Valuation Multiples */}
                    <div className="space-y-3 border-t border-[var(--border-primary)]/60 pt-4">
                      <span className="text-xs text-[var(--text-muted)] font-extrabold uppercase tracking-wider">Valuation & Growth</span>
                      
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-tertiary)] font-medium flex items-center gap-1">PE Ratio: <InfoTooltip entry={FUNDA_INFO_MAP.peRatio} size="sm" /></span>
                        <span className="font-extrabold">{Number(fundamentals.peRatio || 0).toFixed(1)}</span>
                      </div>
                      
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-tertiary)] font-medium flex items-center gap-1">Median PE (3Y/5Y): <InfoTooltip entry={FUNDA_INFO_MAP.peMedian} size="sm" /></span>
                        <span className="font-extrabold">
                          {fundamentals.peMedians?.pe3Y ? Number(fundamentals.peMedians.pe3Y).toFixed(1) : '—'} / 
                          {fundamentals.peMedians?.pe5Y ? Number(fundamentals.peMedians.pe5Y).toFixed(1) : '—'}
                          {fundamentals.peMedians?.pe10Y ? ` / ${Number(fundamentals.peMedians.pe10Y).toFixed(1)}` : ''}
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-tertiary)] font-medium flex items-center gap-1">Market Capitalization: <InfoTooltip entry={FUNDA_INFO_MAP.marketCap} size="sm" /></span>
                        <span className="font-extrabold">{formatMarketCap(fundamentals.marketCap)}</span>
                      </div>
                    </div>

                    {/* Efficiency & Balance Sheet */}
                    <div className="space-y-3 border-t border-[var(--border-primary)]/60 pt-4">
                      <span className="text-xs text-[var(--text-muted)] font-extrabold uppercase tracking-wider">Safety & Efficiency</span>
                      
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-tertiary)] font-medium flex items-center gap-1">Return on Equity (ROE): <InfoTooltip entry={FUNDA_INFO_MAP.roe} size="sm" /></span>
                        <span className="font-extrabold">{formatPct(fundamentals.returnOnEquity)}</span>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-tertiary)] font-medium flex items-center gap-1">ROCE: <InfoTooltip entry={FUNDA_INFO_MAP.roce} size="sm" /></span>
                        <span className="font-extrabold">{formatPct(fundamentals.roce)}</span>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-tertiary)] font-medium flex items-center gap-1">Net Debt to Equity: <InfoTooltip entry={FUNDA_INFO_MAP.debtToEquity} size="sm" /></span>
                        <span className="font-extrabold">{Number(fundamentals.netDebtToEquity || 0).toFixed(2)}</span>
                      </div>

                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-tertiary)] font-medium flex items-center gap-1">52W Range High: <InfoTooltip entry={FUNDA_INFO_MAP.fiftyTwoWeekHigh} size="sm" /></span>
                        <span className="font-extrabold text-[var(--text-secondary)]">₹ {Number(fundamentals.fiftyTwoWeekHigh || 0).toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                    {/* Sales & Profit vs ATH */}
                    <div className="space-y-3 border-t border-[var(--border-primary)]/60 pt-4">
                      <span className="text-xs text-[var(--text-muted)] font-extrabold uppercase tracking-wider flex items-center gap-1">
                        <Sparkles className="h-3 w-3 text-blue-500" /> High Growth Potential
                      </span>
                      
                      <div className="space-y-2.5">
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[var(--text-tertiary)] flex items-center gap-1">Sales (vs ATH): <InfoTooltip entry={FUNDA_INFO_MAP.salesAth} size="sm" /></span>
                            <span className="font-bold">{formatCr(fundamentals.currentSales)} / {formatCr(fundamentals.athSales)}</span>
                          </div>
                          <div className="w-full h-1.5 bg-[var(--bg-tertiary)] rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-blue-500 rounded-full"
                              style={{ width: `${Math.min(100, ((fundamentals.currentSales || 0) / (fundamentals.athSales || 1)) * 100)}%` }}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-[var(--text-tertiary)] flex items-center gap-1">Net Profit (vs ATH): <InfoTooltip entry={FUNDA_INFO_MAP.profitAth} size="sm" /></span>
                            <span className="font-bold">{formatCr(fundamentals.currentNetProfit)} / {formatCr(fundamentals.athNetProfit)}</span>
                          </div>
                          <div className="w-full h-1.5 bg-[var(--bg-tertiary)] rounded-full overflow-hidden">
                            <div 
                              className="h-full bg-emerald-500 rounded-full"
                              style={{ width: `${Math.min(100, ((fundamentals.currentNetProfit || 0) / (fundamentals.athNetProfit || 1)) * 100)}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
           </div>

           {/* Column 2: ABCD Timeline & Strategic Narrative */}
           <div className="space-y-6">
              {/* Guided Storytelling & Trade Targets Panel */}
              {activeStrategy && (
                <div className={`p-5 rounded-3xl border space-y-4 ${
                  'bg-[var(--bg-secondary)]/40 border-[var(--border-primary)]'
                }`}>
                  <div className="flex items-center gap-2 border-b border-[var(--border-primary)]/60 pb-3">
                    <Sparkles className="h-4 w-4 text-blue-500" />
                    <span className="text-xs font-extrabold text-[var(--text-muted)] uppercase tracking-wider">Strategic Narrative</span>
                  </div>
                  <div>
                    <h3 className="text-xs font-bold uppercase text-[var(--text-secondary)]">{STRATEGY_NAMES[activeStrategyId || ''] || activeStrategyId}</h3>
                    <p className="text-xs text-[var(--text-tertiary)] mt-2 font-medium leading-relaxed bg-[var(--bg-primary)]/45 p-3 rounded-2xl border border-slate-900/50">
                      {getStorytellingText()}
                    </p>
                  </div>
                  <div className="space-y-2 pt-2 border-t border-[var(--border-primary)]/40">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-[var(--text-tertiary)] font-bold">Setup Level:</span>
                      <span className="font-extrabold text-emerald-400">₹ {Number(activeStrategy.entryPrice || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-[var(--text-tertiary)] font-bold">Model Ref:</span>
                      <span className="font-extrabold text-blue-400">₹ {Number(activeStrategy.target || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs border-t border-[var(--border-primary)]/40 pt-2">
                      <span className="text-[var(--text-tertiary)] font-bold">Est. Range:</span>
                      <span className="font-extrabold text-emerald-400">
                        +{(((Number(activeStrategy.target || 0) - Number(activeStrategy.entryPrice || 0)) / Math.max(1, Number(activeStrategy.entryPrice || 1))) * 100).toFixed(1)}%
                      </span>
                    </div>
                    {activeStrategy.triggerDate && (
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-[var(--text-tertiary)] font-bold">Last Trigger:</span>
                        <span className={`font-extrabold ${activeStrategy.isStale ? 'text-amber-400' : 'text-[var(--text-secondary)]'}`}>
                          {activeStrategy.triggerDate}
                          {activeStrategy.signalAgeBars != null && activeStrategy.signalAgeBars > 0 && (
                            <span className="text-[10px] text-[var(--text-muted)] font-medium ml-1">
                              ({activeStrategy.signalAgeBars} bars ago)
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                    {activeStrategy.targets && activeStrategy.targets.length > 0 && (
                      <div className="border-t border-[var(--border-primary)]/40 pt-2 space-y-1.5">
                        <span className="text-[var(--text-tertiary)] font-bold text-xs">Short-Term Targets Ladder (D→C→B→A):</span>
                        {activeStrategy.targets.map((t: any, i: number) => (
                          <div key={i} className="flex justify-between items-center text-xs">
                            <span className="text-[var(--text-secondary)] font-mono">T{i + 1} · Level {t.level}</span>
                            <span className="font-extrabold text-emerald-400">
                              ₹ {Number(t.price || 0).toLocaleString('en-IN')} <span className="text-emerald-500/80">+{t.gainPct}%</span>
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ABCD Tranche Laddering Visual Timeline */}
              {activeStrategy && (
                <div className={`p-5 rounded-3xl border ${
                  'bg-[var(--bg-secondary)]/40 border-[var(--border-primary)]'
                }`}>
                  <div className="flex justify-between items-center mb-5 border-b border-[var(--border-primary)]/60 pb-3">
                    <div className="flex items-center gap-2">
                      <Target className="h-4 w-4 text-blue-500" />
                      <span className="text-xs font-extrabold text-[var(--text-muted)] uppercase tracking-wider">
                        ABCD Tranche Timeline
                      </span>
                    </div>
                    {activeStrategy.isStale ? (
                      <div className="flex items-center gap-1 text-caption text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                        <AlertTriangle className="h-3 w-3" /> Stale Setup — Retest Pending
                      </div>
                    ) : activeStrategy.isBuyZone && (
                      <div className="flex items-center gap-1 text-caption text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full uppercase tracking-wider">
                        <CheckCircle2 className="h-3 w-3" /> Safe Entry Active
                      </div>
                    )}
                  </div>

                  {/* Ladder visual pipeline */}
                  {activeStrategy.abcd ? (
                    <div className="grid grid-cols-2 gap-3 mt-2">
                      {Object.entries(activeStrategy.abcd)
                        .filter(([key]) => ['a', 'b', 'c', 'd'].includes(key.toLowerCase()))
                        .map(([key, val]: [string, any]) => {
                        const upper = key.toUpperCase();
                        const isShortTerm = activeStrategy.timeframe === 'SHORT_TERM';
                        // A is the signal anchor (never a buy) — show neutral anchor state.
                        const isAnchor = isShortTerm && upper === 'A';
                        const isPassed = !isAnchor && activeStrategy.tranche
                          ? upper.charCodeAt(0) <= activeStrategy.tranche.toUpperCase().charCodeAt(0)
                          : false;
                        const isActive = activeStrategy.tranche === upper;

                        return (
                          <div
                            key={key}
                            className={`p-3.5 rounded-2xl border transition-all relative ${
                              isActive
                                ? 'bg-blue-600/10 border-blue-500/40 text-blue-400 shadow-[0_0_15px_rgba(59,130,246,0.06)]'
                                : (isPassed
                                  ? 'bg-[var(--bg-secondary)]/60 border-[var(--border-primary)]/80 text-[var(--text-secondary)]'
                                  : 'bg-[var(--bg-primary)]/20 border-[var(--border-primary)]/80 text-slate-600 opacity-60')
                            }`}
                          >
                            <div className="flex justify-between items-center mb-1.5">
                              <span className="text-xs font-extrabold uppercase tracking-wider">
                                {isAnchor ? 'Anchor A' : `Tranche ${upper}`}
                              </span>
                              {isActive && (
                                <span className="h-2.5 w-2.5 rounded-full bg-blue-500 animate-ping absolute top-3 right-3" />
                              )}
                            </div>
                            <div className="space-y-0.5">
                              <h4 className="text-md font-bold italic">₹ {Number(val.price).toLocaleString('en-IN')}</h4>
                              <p className="text-[7.5px] font-extrabold uppercase tracking-wider text-[var(--text-muted)] truncate">
                                {val.date ? `${val.date}` : 'Not Triggered'}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-6 text-center text-xs text-[var(--text-muted)] flex flex-col items-center justify-center gap-2">
                      <AlertTriangle className="h-5 w-5 text-amber-500" />
                      <span className="text-caption">No ABCD Tranche settings for this strategy.</span>
                      <div className="grid grid-cols-2 gap-4 w-full mt-2 border border-[var(--border-primary)] p-3 rounded-2xl bg-[var(--bg-primary)]/30">
                        <div className="text-left">
                          <span className="text-xs text-[var(--text-muted)] uppercase font-extrabold">Setup Level</span>
                          <p className="text-sm font-bold text-emerald-400 italic">₹ {Number(activeStrategy.entryPrice || 0).toLocaleString('en-IN')}</p>
                        </div>
                        <div className="text-left">
                          <span className="text-xs text-[var(--text-muted)] uppercase font-extrabold">Projection</span>
                          <p className="text-sm font-bold text-blue-400 italic">₹ {Number(activeStrategy.target || 0).toLocaleString('en-IN')}</p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
           </div>

           {/* Column 3: Trust Dial & Verification */}
           <div className="space-y-6">
              {/* Institutional Trust Dial */}
              {activeStrategy && (
                <div className={`p-5 rounded-3xl border flex flex-col ${
                  'bg-[var(--bg-secondary)]/40 border-[var(--border-primary)]'
                }`}>
                  <div className="flex justify-between items-center mb-4 border-b border-[var(--border-primary)]/60 pb-3">
                    <span className="text-xs font-extrabold text-[var(--text-muted)] uppercase tracking-wider">Setup confidence</span>
                    <span className={`px-2.5 py-0.5 rounded-full text-caption ${confidence.bg} ${confidence.color} border border-current/20`}>
                      {confidence.level.split(' / ')[0]}
                    </span>
                  </div>
                  <div className="flex items-center gap-4">
                    <ConfidenceGauge score={confidence.score} size="sm" label="" className="shrink-0" />
                    <div>
                      <h4 className="text-caption">Rating: {confidence.score}/100</h4>
                      <p className="text-xs text-[var(--text-muted)] mt-1 font-bold">Measures model alignment and price-zone position. It is not a probability of profit.</p>
                    </div>
                  </div>

                  {/* Slider Track (Miniaturized Range Visualization) */}
                  <div className="relative pt-6 pb-2 px-1 border-t border-[var(--border-primary)]/40 mt-4">
                    <div className="h-1.5 w-full bg-[var(--bg-tertiary)] rounded-full relative">
                      <div 
                        className="absolute h-full bg-emerald-500/30 rounded-full"
                        style={{ left: `${rangeInfo.bottomPct}%`, right: `${100 - rangeInfo.entryPct}%` }}
                      />
                      <div 
                        className="absolute h-full bg-blue-500/20 rounded-full"
                        style={{ left: `${rangeInfo.entryPct}%`, right: `${100 - rangeInfo.targetPct}%` }}
                      />
                    </div>
                    <div 
                      className="absolute -top-1.5 flex flex-col items-center"
                      style={{ left: `${rangeInfo.bottomPct}%`, transform: 'translateX(-50%)' }}
                    >
                      <div className="h-3 w-0.5 bg-slate-500" />
                      <span className="text-[7px] font-bold text-[var(--text-muted)] mt-0.5">Floor</span>
                    </div>
                    <div 
                      className="absolute -top-1.5 flex flex-col items-center"
                      style={{ left: `${rangeInfo.entryPct}%`, transform: 'translateX(-50%)' }}
                    >
                      <div className="h-3 w-1 bg-emerald-500" />
                      <span className="text-[7px] font-bold text-emerald-400 mt-0.5">Entry</span>
                    </div>
                    <div 
                      className="absolute -top-1.5 flex flex-col items-center"
                      style={{ left: `${rangeInfo.targetPct}%`, transform: 'translateX(-50%)' }}
                    >
                      <div className="h-3 w-1 bg-blue-500" />
                      <span className="text-[7px] font-bold text-blue-400 mt-0.5">Reference</span>
                    </div>
                    <div 
                      className="absolute -top-4 flex flex-col items-center z-10 transition-all duration-300"
                      style={{ left: `${rangeInfo.currentPct}%`, transform: 'translateX(-50%)' }}
                    >
                      <div className="px-1 py-0.2 rounded bg-blue-600 text-[6.5px] font-bold text-[var(--text-primary)] shadow">
                        ₹{Math.round(fundamentals.price)}
                      </div>
                      <div className="w-1.5 h-1.5 rounded-full bg-[var(--bg-primary)] border border-blue-600 mt-0.5" />
                    </div>
                  </div>
                </div>
              )}

              {/* Deep Link & Verification panel */}
              <div className={`p-5 rounded-3xl border space-y-4 ${
                'bg-[var(--bg-secondary)]/40 border-[var(--border-primary)]'
              }`}>
                <div className="space-y-1">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--text-muted)]">Independent chart check</span>
                  <p className="text-xs font-bold text-[var(--text-tertiary)]">Open {symbol} on TradingView and compare the displayed levels before recording a decision.</p>
                </div>
                <a
                  href={`https://www.tradingview.com/chart/?symbol=NSE:${symbol}&interval=1H`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-[var(--text-primary)] font-extrabold text-xs tracking-wider uppercase shadow-lg shadow-blue-500/20 transition-all justify-center w-full"
                >
                  <ArrowUpRight className="h-4 w-4" />
                  <span>Verify on TradingView</span>
                </a>
              </div>
           </div>

        </section>
      </main>
    </div>
  );
};

export default ChartsTerminal;
