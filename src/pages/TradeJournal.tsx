import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BookOpen,
  Clock,
  Wallet,
  TrendingUp,
  Activity,
  Download,
  Plus,
  Trash2,
  CheckCircle2,
  RotateCcw,
  X,
  ArrowUpDown,
  Square,
  CheckSquare,
  Share2,
  BarChart3,
  AlertCircle,
  Info,
  Search,
  Check,
  Pencil
} from 'lucide-react';
import { Link } from 'react-router-dom';
import Breadcrumbs from '../components/ui/Breadcrumbs';
import { BASKETS, STRATEGIES } from '../data/stocks';
import { safeJsonParse, getApiUrl } from '../lib/api-utils';
import { authFetch } from '../lib/authFetch';
import { toast } from 'sonner';
import { useAuth } from '../context/AuthContext';
import type { TradeRecord } from '../types';
import { motion } from 'framer-motion';

const API_URL = getApiUrl();
const PAPER_TRADES_KEY = 'mb_paper_trades';
const PAPER_TRADES_VERSION = '1.0';
const TRADE_SYMBOLS = Array.from(new Set(Object.values(BASKETS).flat())).sort();
const formatCagr = (value: number | null) => {
  if (value === null || !Number.isFinite(value)) return '—';
  if (value > 9999.99) return '>9,999.99%';
  if (value < -99.99) return '<-99.99%';
  return `${value >= 0 ? '+' : ''}${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
};

const TradeJournalPage: React.FC = () => {
  const { user } = useAuth();
  const isFreeUser = user?.tier === 'free' || !user;
  const usePaperMode = isFreeUser;

  const [trades, setTrades] = useState<TradeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSegment, setActiveSegment] = useState<'OPEN' | 'CLOSED'>('OPEN');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showCloseModal, setShowCloseModal] = useState<TradeRecord | null>(null);
  const [showEditModal, setShowEditModal] = useState<TradeRecord | null>(null);
  const [symbolSearch, setSymbolSearch] = useState('');
  const [showSymbolResults, setShowSymbolResults] = useState(false);
  const [activeSymbolIndex, setActiveSymbolIndex] = useState(0);
  const [livePrices, setLivePrices] = useState<Record<string, number>>({});
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' } | null>({ key: 'entry_date', direction: 'desc' });
  const [showPaperDisclaimer, setShowPaperDisclaimer] = useState(false);
  const [isSavingExit, setIsSavingExit] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [newTrade, setNewTrade] = useState({
    symbol: '',
    entry_price: '',
    quantity: '',
    target_price: '',
    stop_loss: '',
    level: 'A',
    entry_date: new Date().toISOString().split('T')[0],
    strategy: STRATEGIES[0].name,
    notes: ''
  });

  const [closeTradeData, setCloseTradeData] = useState({
    exit_price: '',
    quantity_to_close: '',
    notes: 'Target Hit'
  });
  const [editTradeData, setEditTradeData] = useState({ symbol: '', entry_date: '', entry_price: '', quantity: '', level: 'A', strategy: '', target_price: '', stop_loss: '', notes: '' });

  const filteredTradeSymbols = useMemo(() => {
    const query = symbolSearch.trim().toUpperCase();
    if (!query) return TRADE_SYMBOLS.slice(0, 12);
    return TRADE_SYMBOLS
      .filter(symbol => symbol.includes(query))
      .sort((a, b) => Number(b.startsWith(query)) - Number(a.startsWith(query)) || a.localeCompare(b))
      .slice(0, 12);
  }, [symbolSearch]);

  const selectTradeSymbol = (symbol: string) => {
    setSymbolSearch(symbol);
    setNewTrade(prev => ({ ...prev, symbol }));
    setShowSymbolResults(false);
    setActiveSymbolIndex(0);
  };

  const fetchLivePrices = useCallback(async (symbols: string[]) => {
    if (symbols.length === 0) return;
    try {
      const symbolQuery = encodeURIComponent(symbols.join(','));
      const res = await fetch(`${API_URL}/api/stock-prices?symbols=${symbolQuery}`);
      const data = await safeJsonParse(res);
      if (res.ok && !data.error) {
        const prices: Record<string, number> = {};
        data.forEach((s: any) => {
          if (s.price) prices[s.symbol] = s.price;
        });
        setLivePrices(prices);
      }
    } catch (e) { console.error('Price fetch failed:', e); }
  }, []);

  // Paper Trading Functions
  const loadPaperTrades = useCallback((): TradeRecord[] => {
    try {
      const stored = localStorage.getItem(PAPER_TRADES_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.version === PAPER_TRADES_VERSION && Array.isArray(parsed.trades)) {
          return parsed.trades.map((t: any) => ({
            ...t,
            isPaper: true,
            paperId: t.paperId || `paper_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
          }));
        }
      }
    } catch (e) {
      console.error('Failed to load paper trades:', e);
    }
    return [];
  }, []);

  const savePaperTrades = useCallback((tradesToSave: TradeRecord[]) => {
    try {
      const paperTrades = tradesToSave.filter(t => (t as any).isPaper);
      localStorage.setItem(PAPER_TRADES_KEY, JSON.stringify({
        version: PAPER_TRADES_VERSION,
        trades: paperTrades,
        updatedAt: new Date().toISOString()
      }));
    } catch (e) {
      console.error('Failed to save paper trades:', e);
    }
  }, []);

  const addPaperTrade = useCallback((trade: Omit<TradeRecord, 'id'> & { paperId?: string }) => {
    const paperTrade: TradeRecord = {
      ...trade,
      isPaper: true,
      paperId: `paper_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      id: undefined // Paper trades don't have server IDs
    } as TradeRecord;
    const updated = [...trades, paperTrade];
    setTrades(updated);
    savePaperTrades(updated);
    return paperTrade;
  }, [trades, savePaperTrades]);

  const updatePaperTrade = useCallback((paperId: string, updates: Partial<TradeRecord>) => {
    const updated = trades.map(t =>
      (t as any).paperId === paperId ? { ...t, ...updates } : t
    );
    setTrades(updated);
    savePaperTrades(updated);
  }, [trades, savePaperTrades]);

  const deletePaperTrade = useCallback((paperId: string) => {
    const updated = trades.filter(t => (t as any).paperId !== paperId);
    setTrades(updated);
    savePaperTrades(updated);
  }, [trades, savePaperTrades]);

  const fetchTrades = useCallback(async () => {
    if (usePaperMode) {
      // Paper trading mode: load from localStorage
      setLoading(true);
      try {
        const paperTrades = loadPaperTrades();
        setTrades(paperTrades);
        if (paperTrades.length > 0) fetchLivePrices(paperTrades.map((t: TradeRecord) => t.symbol));
      } catch (e) { console.error('Paper trades load failed:', e); }
      finally { setLoading(false); }
    } else {
      // Authenticated mode: fetch from server
      setLoading(true);
      try {
        const res = await authFetch('/api/trades');
        const data = await safeJsonParse(res);
        if (res.status === 401 || res.status === 403 || data?.error === 'Invalid token.' || data?.error === 'Access denied.') {
          window.location.href = '/login';
          return;
        }
        if (res.ok && !data.error) {
          setTrades(data);
          if (data.length > 0) fetchLivePrices(data.map((t: TradeRecord) => t.symbol));
        }
      } catch (e) { console.error('Trades fetch failed:', e); }
      finally { setLoading(false); }
    }
  }, [usePaperMode, fetchLivePrices, loadPaperTrades]);

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades]);

  const handleSort = (key: string) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
    setSortConfig({ key, direction });
  };

  const processedTrades = useMemo(() => {
    const tradeData = trades.filter(t => t.status === activeSegment).map(t => {
      const entryPrice = Number(t.entry_price) || 0;
      const quantity = Number(t.quantity) || 0;
      const cmp = Number(livePrices[t.symbol]) || entryPrice;
      const price = activeSegment === 'OPEN' ? cmp : (Number(t.exit_price) || entryPrice);

      const invested = quantity * entryPrice;
      const currentVal = quantity * price;
      const pnl = currentVal - invested;
      const pnlPer = invested > 0 ? (pnl / invested) * 100 : 0;

      const targetPrice = Number(t.target_price) || (entryPrice * 1.25);
      const targetVal = targetPrice;
      const gap = ((targetPrice - cmp) / (cmp || 1)) * 100;

      const d1 = t.entry_date ? new Date(t.entry_date).getTime() : Date.now();
      const d2 = (t.exit_date && activeSegment === 'CLOSED') ? new Date(t.exit_date).getTime() : Date.now();
      const diff = d2 - d1;
      const days = isNaN(diff) ? 1 : Math.max(1, Math.ceil(diff / (1000 * 60 * 60 * 24)));
      const annualGain = days > 0 ? (pnlPer / days * 365) : 0;

      return { ...t, cmp, price, invested, currentVal, pnl, pnlPer, targetVal, gap, days, annualGain };
    });
    if (sortConfig) {
      tradeData.sort((a, b) => {
        const valA = (a as any)[sortConfig.key];
        const valB = (b as any)[sortConfig.key];
        if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
        if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }
    return tradeData;
  }, [trades, activeSegment, livePrices, sortConfig]);

  const summaryStats = useMemo(() => {
    const totalBuyValue = processedTrades.reduce((acc, t) => acc + (t.invested || 0), 0);
    const totalPnl = processedTrades.reduce((acc, t) => acc + (t.pnl || 0), 0);
    const totalPnlPer = totalBuyValue > 0 ? (totalPnl / totalBuyValue) * 100 : 0;

    const totalDays = processedTrades.reduce((acc, t) => acc + (t.days || 0), 0);
    const avgDays = processedTrades.length > 0 ? totalDays / processedTrades.length : 0;

    const profitable = processedTrades.filter(t => (t.pnl || 0) > 0).length;
    const winRate = processedTrades.length ? (profitable / processedTrades.length) * 100 : 0;
    return { totalBuyValue, totalPnl, totalPnlPer, avgDays, winRate };
  }, [processedTrades]);

  const journalOverview = useMemo(() => {
    const open = trades.filter(t => t.status === 'OPEN');
    const closed = trades.filter(t => t.status === 'CLOSED' && Number(t.exit_price) > 0);
    const openInvested = open.reduce((sum, t) => sum + Number(t.entry_price || 0) * Number(t.quantity || 0), 0);
    const openValue = open.reduce((sum, t) => sum + (Number(livePrices[t.symbol]) || Number(t.entry_price || 0)) * Number(t.quantity || 0), 0);
    const openPnl = openValue - openInvested;
    const closedInvested = closed.reduce((sum, t) => sum + Number(t.entry_price || 0) * Number(t.quantity || 0), 0);
    const closedValue = closed.reduce((sum, t) => sum + Number(t.exit_price || 0) * Number(t.quantity || 0), 0);
    const closedPnl = closedValue - closedInvested;
    const weightedHoldingDays = closedInvested > 0
      ? closed.reduce((sum, t) => {
          const entry = new Date(t.entry_date).getTime();
          const exit = new Date(t.exit_date || t.entry_date).getTime();
          const days = Math.max(1, Math.ceil((exit - entry) / 86400000));
          return sum + days * Number(t.entry_price || 0) * Number(t.quantity || 0);
        }, 0) / closedInvested
      : 0;
    const closedCagr = closedInvested > 0 && closedValue > 0 && weightedHoldingDays > 0
      ? (Math.pow(closedValue / closedInvested, 365 / weightedHoldingDays) - 1) * 100
      : null;
    return {
      openCount: open.length,
      openInvested,
      openPnl,
      openPnlPct: openInvested ? (openPnl / openInvested) * 100 : 0,
      closedCount: closed.length,
      closedValue,
      closedPnl,
      closedPnlPct: closedInvested ? (closedPnl / closedInvested) * 100 : 0,
      closedCagr,
      weightedHoldingDays,
    };
  }, [trades, livePrices]);

  const handleBulkDelete = async () => {
    if (!window.confirm(`Delete ${selectedIds.length} records?`)) return;
    try {
      const res = await authFetch('/api/trades/batch-delete', {
        method: 'POST',
        body: JSON.stringify({ ids: selectedIds })
      });
      const data = await safeJsonParse(res);
      if (res.ok) {
        const count = selectedIds.length;
        setSelectedIds([]);
        await fetchTrades();
        toast.success(`${count} ${count === 1 ? 'record' : 'records'} deleted.`);
      } else toast.error(data.error || 'Selected records could not be deleted.');
    } catch (e) { console.error(e); toast.error('Selected records could not be deleted.'); }
  };

  const handleExportTrades = () => {
    const headers = ['Symbol', 'Quantity', 'Open Price', 'Open Date', 'Objective Price', 'Level', 'Close Price', 'Close Date', 'Strategy', 'Status', 'Notes'];
    const rows = trades.map(t => [
      t.symbol, t.quantity, t.entry_price, t.entry_date, t.target_price, t.level, t.exit_price || '', t.exit_date || '', t.strategy, t.status, t.notes || ''
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `MarketBeacon_Export_${new Date().toISOString().split('T')[0]}.csv`);
    link.click();
    URL.revokeObjectURL(url);
    toast.success(`${trades.length} ${trades.length === 1 ? 'trade' : 'trades'} exported.`);
  };

  const handleShareTrade = async (trade: TradeRecord & { pnlPer?: number; pnl?: number; days?: number }) => {
    const isClosed = trade.status === 'CLOSED';
    const text = isClosed
      ? `✅ *Trade Booked: ${trade.symbol}*
📈 Yield: ${(trade.pnlPer || 0).toFixed(2)}% (+₹${Math.abs(trade.pnl || 0).toLocaleString()})
⚡️ Strategy: ${trade.strategy}
📅 Duration: ${trade.days} Days

#MarketBeacon #ResearchSuccess #InstitutionalMatrix`
      : `🔥 *Research Tracking: ${trade.symbol}*
⚡️ Strategy: ${trade.strategy}
🎯 Objective: ₹${trade.target_price || '-'}
📊 Live ROI: ${(trade.pnlPer || 0).toFixed(2)}%

#MarketBeacon #LiveResearch #TradingTerminal`;

    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${trade.symbol} details copied.`);
    } catch {
      toast.error('Clipboard access was blocked. Allow clipboard access and try again.');
    }
  };

  const handleReopenTrade = async (trade: TradeRecord) => {
    if (!window.confirm(`Re-open ${trade.symbol}?`)) return;
    try {
      const res = await authFetch(`/api/trades/${trade.id}/reopen`, { method: 'PATCH' });
      const data = await safeJsonParse(res);
      if (!res.ok) return toast.error(data.error || 'The trade could not be reopened.');
      await fetchTrades();
      toast.success(`${trade.symbol} moved back to Open Positions.`);
    } catch { toast.error('The trade could not be reopened.'); }
  };

  const handleDeleteTrade = async (trade: TradeRecord) => {
    if (!window.confirm(`Delete ${trade.symbol} permanently?`)) return;
    try {
      const res = await authFetch(`/api/trades/${trade.id}`, { method: 'DELETE' });
      const data = await safeJsonParse(res);
      if (!res.ok) return toast.error(data.error || 'The trade could not be deleted.');
      await fetchTrades();
      toast.success(`${trade.symbol} deleted.`);
    } catch { toast.error('The trade could not be deleted.'); }
  };

  const openEditTrade = (trade: TradeRecord) => {
    setEditTradeData({
      symbol: trade.symbol,
      entry_date: trade.entry_date,
      entry_price: String(trade.entry_price),
      quantity: String(trade.quantity),
      level: trade.level || 'A',
      strategy: trade.strategy || '',
      target_price: trade.target_price == null ? '' : String(trade.target_price),
      stop_loss: trade.stop_loss == null ? '' : String(trade.stop_loss),
      notes: trade.notes || ''
    });
    setShowEditModal(trade);
  };

  const handleSaveEdit = async () => {
    if (!showEditModal?.id) return;
    const entryPrice = Number(editTradeData.entry_price);
    const quantity = Number(editTradeData.quantity);
    if (!editTradeData.symbol.trim() || !editTradeData.entry_date || entryPrice <= 0 || !Number.isInteger(quantity) || quantity <= 0) {
      return toast.error('Enter a valid symbol, date, positive price, and whole quantity.');
    }
    setIsSavingEdit(true);
    try {
      const payload = { ...editTradeData, symbol: editTradeData.symbol.trim().toUpperCase(), entry_price: entryPrice, quantity };
      if (usePaperMode && (showEditModal as any).paperId) {
        updatePaperTrade((showEditModal as any).paperId, payload as any);
      } else {
        const res = await authFetch(`/api/trades/${showEditModal.id}/details`, { method: 'PATCH', body: JSON.stringify(payload) });
        const data = await safeJsonParse(res);
        if (!res.ok) return toast.error(data.error || 'The open lot could not be updated.');
        await fetchTrades();
      }
      setShowEditModal(null);
      toast.success(`${payload.symbol} open lot updated.`);
    } catch { toast.error('The open lot could not be updated.'); }
    finally { setIsSavingEdit(false); }
  };

  /* CSV import was intentionally removed from this page; Export is the only file action. */
  /*
  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImporting(true);

    Papa.parse(file, {
      header: false,
      skipEmptyLines: 'greedy',
      complete: async (results) => {
        try {
          const rawRows = results.data as string[][];
          const headerIdx = rawRows.findIndex(r => r.some(c => ['stock', 'symbol', 'instrument'].includes(String(c).toLowerCase().trim())));
          if (headerIdx === -1) {
            toast("No valid header found. Ensure your CSV has a column named 'Symbol' or 'Stock'.");
            setIsImporting(false);
            return;
          }

          const headerRow = rawRows[headerIdx].map(h => String(h).toLowerCase().replace(/[^a-z0-9]/g, ''));
          const dataRows = rawRows.slice(headerIdx + 1);
          const tradesToImport = dataRows.map((row) => {
            const findVal = (keywords: string[]) => {
              const colIdx = headerRow.findIndex(h => keywords.some(kw => h.includes(kw)));
              return colIdx !== -1 ? row[colIdx] : null;
            };
            const symbol = findVal(['symbol', 'stock', 'instrument']);
            const buyPrice = findVal(['buyprice', 'buyrate', 'avg', 'cost', 'entryprice']);
            const qty = findVal(['qty', 'quantity', 'units']);
            const rawBuyDate = findVal(['buydate', 'entrydate', 'date']);
            const sellPrice = findVal(['sellprice', 'exitprice', 'cmp']);
            const rawSellDate = findVal(['selldate', 'exitdate']);
            const status = findVal(['status', 'type', 'state']);

            if (!symbol || !buyPrice || !qty || String(symbol).toLowerCase().includes('total')) return null;

            const formatDate = (raw: unknown) => {
              if (!raw) return new Date().toISOString().split('T')[0];
              const d = new Date(raw as string | number);
              return isNaN(d.getTime()) ? new Date().toISOString().split('T')[0] : d.toISOString().split('T')[0];
            };

            const buyDate = formatDate(rawBuyDate);
            const sellDate = rawSellDate ? formatDate(rawSellDate) : null;
            const tradeStatus = (sellDate || (status && String(status).toLowerCase().includes('booked'))) ? 'CLOSED' : 'OPEN';

            return {
              symbol: String(symbol).toUpperCase().trim(),
              entry_price: parseFloat(String(buyPrice).replace(/[^0-9.]/g, '')),
              quantity: parseInt(String(qty).replace(/[^0-9]/g, '')),
              target_price: parseFloat(String(findVal(['target', 'objective']) || '0')) || 0,
              level: findVal(['level']) || 'A',
              entry_date: buyDate,
              exit_date: sellDate,
              exit_price: sellPrice ? parseFloat(String(sellPrice).replace(/[^0-9.]/g, '')) : null,
              status: tradeStatus,
              strategy: findVal(['strategy']) || 'CSV Import',
              notes: findVal(['notes', 'remark']) || ''
            };
          }).filter((t) => t && t.symbol && t.entry_price > 0);

          if (tradesToImport.length === 0) {
            toast("No valid trades detected. Check column names like 'Symbol', 'Open Price', and 'Qty'.");
            setIsImporting(false);
            return;
          }

          const res = await authFetch('/api/trades/batch', {
            method: 'POST',
            body: JSON.stringify({ trades: tradesToImport })
          });

          const data = await safeJsonParse(res);
          if (res.ok && !data.error) {
            toast(`Import Successful!`);
            fetchTrades();
          } else {
            toast("Server Error: " + (data.error || "Failed to save trades."));
          }
        } catch (err: unknown) {
          toast("Processing Error: " + (err instanceof Error ? err.message : 'Unknown error'));
        } finally {
          setIsImporting(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      }
    });
  };
  */

  const handleAddTrade = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!newTrade.symbol || !TRADE_SYMBOLS.includes(newTrade.symbol)) {
      toast.error('Select a supported stock from the dropdown.');
      return;
    }
    const entryPrice = parseFloat(newTrade.entry_price);
    const quantity = parseInt(newTrade.quantity);
    if (!Number.isFinite(entryPrice) || entryPrice <= 0 || !Number.isInteger(quantity) || quantity <= 0) {
      toast.error('Enter a valid entry price and quantity greater than zero.');
      return;
    }
    const targetPrice = newTrade.target_price ? parseFloat(newTrade.target_price) : (entryPrice * 1.25);
    const stopLoss = newTrade.stop_loss ? parseFloat(newTrade.stop_loss) : undefined;
    const payload = {
      ...newTrade,
      entry_price: entryPrice,
      quantity,
      target_price: targetPrice,
      stop_loss: stopLoss,
    };
    try {
      if (usePaperMode) {
        // Paper trading mode: save to localStorage
        addPaperTrade({
          ...payload,
          status: 'OPEN',
          paperId: `paper_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          isPaper: true,
        });
        setShowAddModal(false);
        setNewTrade({ symbol: '', entry_price: '', quantity: '', target_price: '', stop_loss: '', level: 'A', entry_date: new Date().toISOString().split('T')[0], strategy: STRATEGIES[0].name, notes: '' });
        setSymbolSearch('');
        toast.success(`${payload.symbol} added to Paper Trading ledger!`);
      } else {
        const res = await authFetch('/api/trades', {
          method: 'POST',
          body: JSON.stringify({ ...payload, stop_loss: stopLoss ?? null }),
        });
        const data = await safeJsonParse(res);
        if (res.ok && !data.error) {
          setShowAddModal(false);
          setNewTrade({ symbol: '', entry_price: '', quantity: '', target_price: '', stop_loss: '', level: 'A', entry_date: new Date().toISOString().split('T')[0], strategy: STRATEGIES[0].name, notes: '' });
          setSymbolSearch('');
          fetchTrades();
          toast.success(`${payload.symbol} was added to your open trades.`);
        } else {
          toast.error(data.error || 'The trade could not be saved. Please try again.');
        }
      }
    } catch (e) { console.error(e); toast.error('The trade could not be saved. Check your connection and try again.'); }
  };

  const handleConfirmClose = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!showCloseModal || !showCloseModal.id) return;
    const exitPrice = Number(closeTradeData.exit_price);
    const quantityToClose = Number(closeTradeData.quantity_to_close);
    if (!Number.isFinite(exitPrice) || exitPrice <= 0) {
      toast.error('Enter a valid exit price greater than zero.');
      return;
    }
    if (!Number.isInteger(quantityToClose) || quantityToClose <= 0 || quantityToClose > showCloseModal.quantity) {
      toast.error(`Enter a whole quantity between 1 and ${showCloseModal.quantity}.`);
      return;
    }
    setIsSavingExit(true);
    try {
      if (usePaperMode) {
        // Paper trading mode: update locally
        const paperId = (showCloseModal as any).paperId;
        if (paperId) {
          updatePaperTrade(paperId, {
            status: 'CLOSED',
            exit_price: exitPrice,
            exit_date: new Date().toISOString().split('T')[0],
            quantity: quantityToClose,
            notes: closeTradeData.notes
          });
          setShowCloseModal(null);
          toast.success(`${showCloseModal.symbol} closed in Paper Trading ledger!`);
        }
      } else {
        const res = await authFetch(`/api/trades/${showCloseModal.id}/close`, {
          method: 'POST',
          body: JSON.stringify({ exit_price: exitPrice, exit_date: new Date().toISOString().split('T')[0], quantity_to_close: quantityToClose, notes: closeTradeData.notes })
        });
        const data = await safeJsonParse(res);
        if (res.ok && !data.error) {
          setShowCloseModal(null);
          await fetchTrades();
          toast.success(data.partial ? `${quantityToClose} ${showCloseModal.symbol} shares closed; ${data.remaining_quantity} remain open.` : `${showCloseModal.symbol} moved to Closed History.`);
        } else {
          toast.error(data.error || 'The trade could not be closed. Please try again.');
        }
      }
    } catch (e) {
      console.error(e);
      toast.error('The trade could not be closed. Check your connection and try again.');
    } finally {
      setIsSavingExit(false);
    }
  };

  const SortIcon = (key: string) => {
    if (sortConfig?.key !== key) return <ArrowUpDown className="h-2 w-2 ml-1 opacity-20" />;
    return <ArrowUpDown className={`h-2 w-2 ml-1 ${sortConfig.direction === 'asc' ? 'text-blue-400' : 'text-[var(--text-tertiary)]'}`} />;
  };

  if (loading) return <div className="flex-1 flex items-center justify-center"><div className="w-10 h-10 border-4 border-[var(--border-primary)] border-t-blue-600 rounded-full animate-spin" /></div>;

  return (
    <div className="flex-1 flex flex-col min-h-0 py-6 px-4 md:px-8 lg:px-10 space-y-6 overflow-hidden font-sans bg-[var(--bg-primary)] pb-24 md:pb-0">
      <Breadcrumbs items={[{ label: 'Trade Journal', href: '#' }]} />
      {/* Paper Trading Mode Banner for Free Users */}
      {usePaperMode && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-amber-500/10 to-amber-500/5 border border-amber-500/30 rounded-2xl p-4 mb-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3">
            <AlertCircle className="w-5 h-5 text-amber-500" />
            <div>
              <p className="text-sm font-bold text-amber-700">Paper Trading Mode Active</p>
              <p className="text-xs text-amber-600">You're on the Free Plan. Trades are saved locally in your browser (localStorage) for paper trading practice. Data persists across sessions but is not synced to the cloud. Upgrade to Pro for cloud sync, alerts, and full history.</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowPaperDisclaimer(true)}
              className="px-3 py-1.5 text-xs font-bold text-amber-700 bg-amber-500/10 border border-amber-500/30 rounded-lg hover:bg-amber-500/20 transition-all"
            >
              Learn More
            </button>
            <Link
              to="/license-desk"
              className="px-3 py-1.5 text-xs font-bold text-white bg-gradient-to-r from-amber-500 to-amber-600 rounded-lg hover:from-amber-600 hover:to-amber-700 transition-all"
            >
              Upgrade to Pro
            </Link>
          </div>
        </motion.div>
      )}

      {/* Paper Trading Disclaimer Modal */}
      {showPaperDisclaimer && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-[var(--bg-primary)]/60 backdrop-blur-md"
          onClick={() => setShowPaperDisclaimer(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-[var(--bg-secondary)] w-full max-w-md rounded-[2.5rem] shadow-2xl p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <Info className="w-5 h-5 text-amber-500" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-[var(--text-primary)]">Paper Trading Mode</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">Free Plan feature</p>
              </div>
            </div>
            <div className="space-y-4 text-sm text-[var(--text-secondary)]">
              <div className="flex items-start gap-3 p-3 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)]">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">Local Storage Only</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Trades saved in your browser's localStorage. Data persists across browser sessions but is tied to this device/browser.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)]">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">No Cloud Sync</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Paper trades are not synced to MarketBeacon servers. Clearing browser data or using a different device will not show your paper trades.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)]">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">Live Prices Still Work</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">CMP and P&L calculations use real-time market data from our API.</p>
                </div>
              </div>
              <div className="flex items-start gap-3 p-3 bg-[var(--bg-primary)] rounded-xl border border-[var(--border-primary)]">
                <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-[var(--text-primary)]">Upgrade Benefits</p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">Pro/Alpha tiers unlock cloud sync, price alerts, detailed analytics, Alpha Hub access, and institutional audit scores.</p>
                </div>
              </div>
            </div>
            <div className="flex space-x-3 mt-8">
              <button
                onClick={() => setShowPaperDisclaimer(false)}
                className="flex-1 py-3 bg-[var(--bg-tertiary)] text-[var(--text-muted)] rounded-2xl text-xs font-bold uppercase hover:bg-slate-200 transition-all"
              >
                Got It
              </button>
              <Link
                to="/license-desk"
                onClick={() => setShowPaperDisclaimer(false)}
                className="flex-1 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-2xl text-xs font-bold uppercase text-center shadow-lg shadow-blue-500/20"
              >
                Upgrade to Pro
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}

      <section className="journal-command relative overflow-hidden rounded-[2rem] border border-slate-800 bg-slate-950 p-6 text-white md:p-8 shrink-0">
        <div className="journal-command-grid absolute inset-0 pointer-events-none" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <div className="flex items-center space-x-2 px-3 py-1.5 bg-violet-400/10 w-fit rounded-full border border-violet-400/20"><BookOpen className="h-3.5 w-3.5 text-violet-300" /><span className="text-[10px] font-black text-violet-300 uppercase tracking-[.18em]">Decision journal</span></div>
          <h1 className="mt-5 text-3xl font-black tracking-tight md:text-5xl">Plan the trade. Track the outcome. Learn from the record.</h1>
          <p className="mt-3 text-sm leading-6 text-slate-300">Save your entry, quantity, risk level and reason before the outcome is known. Update the position when it closes, then use the history to improve your process.</p>
          <div className="mt-5 flex flex-wrap gap-2 text-xs text-slate-400"><span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">1 · Add plan</span><span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">2 · Track live P&amp;L</span><span className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2">3 · Close and review</span></div>
        </div>
        <div className="flex items-center space-x-3 flex-shrink-0">
           <div className="flex items-center space-x-2 ml-4 flex-wrap gap-y-2">
              <button onClick={handleExportTrades} className="p-3 bg-[var(--bg-secondary)] border border-[var(--border-secondary)] text-[var(--text-muted)] rounded-2xl shadow-sm hover:bg-emerald-500/10 hover:text-emerald-400 transition-all flex items-center space-x-2" title="Export Your Trades"><Download className="h-4 w-4" /><span className="text-caption">Export</span></button>
              <button data-tour="journal-add" onClick={() => setShowAddModal(true)} className="px-6 py-3 bg-violet-500 text-white rounded-2xl text-caption shadow-lg shadow-violet-500/20 flex items-center space-x-2 hover:bg-violet-400"><Plus className="h-4 w-4" /><span>Add trade</span></button>
           </div>
        </div>
        </div>
        <div className="relative mt-7 grid grid-cols-1 gap-3 border-t border-slate-800 pt-6 sm:grid-cols-3">
          <div className="rounded-2xl border border-blue-400/20 bg-blue-400/10 p-4">
            <div className="flex items-center justify-between gap-3"><span className="text-[10px] font-black uppercase tracking-[.14em] text-blue-300">Open lots</span><span className="rounded-full bg-blue-400/15 px-2 py-1 text-[10px] font-bold text-blue-200">{journalOverview.openCount}</span></div>
            <p className="mt-3 text-lg font-black text-white">₹{journalOverview.openInvested.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
            <p className={`mt-1 text-xs font-bold ${journalOverview.openPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {journalOverview.openPnl >= 0 ? '+' : '-'}₹{Math.abs(journalOverview.openPnl).toLocaleString('en-IN', { maximumFractionDigits: 0 })} · {journalOverview.openPnlPct >= 0 ? '+' : ''}{journalOverview.openPnlPct.toFixed(2)}% unrealized
            </p>
          </div>
          <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 p-4">
            <div className="flex items-center justify-between gap-3"><span className="text-[10px] font-black uppercase tracking-[.14em] text-emerald-300">Closed lots</span><span className="rounded-full bg-emerald-400/15 px-2 py-1 text-[10px] font-bold text-emerald-200">{journalOverview.closedCount}</span></div>
            <p className="mt-3 text-lg font-black text-white">₹{journalOverview.closedValue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</p>
            <p className={`mt-1 text-xs font-bold ${journalOverview.closedPnl >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {journalOverview.closedPnl >= 0 ? '+' : '-'}₹{Math.abs(journalOverview.closedPnl).toLocaleString('en-IN', { maximumFractionDigits: 0 })} · {journalOverview.closedPnlPct >= 0 ? '+' : ''}{journalOverview.closedPnlPct.toFixed(2)}% realized
            </p>
          </div>
          <div className="rounded-2xl border border-violet-400/20 bg-violet-400/10 p-4" title="Annualized from the combined closed-trade return using capital-weighted average holding time.">
            <span className="text-[10px] font-black uppercase tracking-[.14em] text-violet-300">Closed return CAGR</span>
            <p className={`mt-3 text-lg font-black ${journalOverview.closedCagr === null ? 'text-slate-400' : journalOverview.closedCagr >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {formatCagr(journalOverview.closedCagr)}
            </p>
            <p className="mt-1 text-xs text-slate-400">{journalOverview.closedCount ? `${journalOverview.weightedHoldingDays.toFixed(0)}-day weighted holding period` : 'Available after closing a trade'}</p>
          </div>
        </div>
      </section>

      {/* 2. Institutional Performance Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 shrink-0 animate-in fade-in slide-in-from-top-4 duration-500">
         <div className="bg-[var(--bg-secondary)] rounded-3xl p-6 border border-[var(--border-primary)] shadow-sm relative overflow-hidden group hover:shadow-md transition-all">
            <div className="absolute top-0 right-0 w-24 h-24 bg-blue-500/5 blur-2xl -mr-8 -mt-8" />
            <div className="flex items-center justify-between mb-3">
               <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider leading-none">{activeSegment === 'OPEN' ? 'Open capital' : 'Closed capital'}</span>
               <Wallet className="h-3.5 w-3.5 text-blue-400" />
            </div>
            <h3 className="text-2xl font-bold text-[var(--text-primary)]">₹{summaryStats.totalBuyValue.toLocaleString(undefined, { maximumFractionDigits: 0 })}</h3>
            <p className="text-caption text-[var(--text-muted)] uppercase tracking-wider mt-1">Capital in Play</p>
         </div>

         <div className="bg-[var(--bg-secondary)] rounded-3xl p-6 border border-[var(--border-primary)] shadow-sm group hover:shadow-md transition-all">
            <div className="flex items-center justify-between mb-3">
               <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider leading-none">
                  {activeSegment === 'OPEN' ? 'Unrealized return (CMP)' : 'Realized return'}
               </span>
               <TrendingUp className={`h-3.5 w-3.5 ${summaryStats.totalPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`} />
            </div>
            <div className="flex items-end space-x-2">
               <h3 className={`text-2xl font-bold ${summaryStats.totalPnl >= 0 ? 'text-emerald-400' : 'text-rose-600'}`}>
                  {summaryStats.totalPnl >= 0 ? '+' : '-'}{summaryStats.totalPnlPer.toFixed(2)}%
               </h3>
               <span className={`text-xs font-bold uppercase mb-1 ${summaryStats.totalPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {summaryStats.totalPnl >= 0 ? '+' : '-'}₹{Math.abs(summaryStats.totalPnl).toLocaleString(undefined, { maximumFractionDigits: 0 })}
               </span>
            </div>
            <p className="text-caption text-[var(--text-muted)] uppercase tracking-wider mt-1">
               {summaryStats.totalPnl >= 0 ? 'Net Gain' : 'Net Loss'}: ₹{Math.abs(summaryStats.totalPnl).toLocaleString(undefined, { maximumFractionDigits: 0 })}
            </p>
         </div>

         <div className="bg-[var(--bg-secondary)] rounded-3xl p-6 border border-[var(--border-primary)] shadow-sm group hover:shadow-md transition-all">
            <div className="flex items-center justify-between mb-3">
               <span className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider leading-none">Average holding time</span>
               <Clock className="h-3.5 w-3.5 text-indigo-500" />
            </div>
            <h3 className="text-2xl font-bold text-[var(--text-primary)]">{summaryStats.avgDays.toFixed(1)} Days</h3>
            <p className="text-caption text-[var(--text-muted)] uppercase tracking-wider mt-1">Holding Duration</p>
         </div>

         <div className="rounded-3xl p-6 border border-blue-500/25 bg-gradient-to-br from-blue-500/15 via-indigo-500/10 to-[var(--bg-secondary)] shadow-sm group hover:shadow-md transition-all">
            <div className="flex items-center justify-between mb-3">
               <span className="text-xs font-bold text-[var(--text-secondary)] uppercase tracking-wider leading-none">
                  {activeSegment === 'OPEN' ? 'Open positions' : 'Profitable records'}
               </span>
               <Activity className="h-3.5 w-3.5 text-blue-500" />
            </div>
            <h3 className="text-2xl font-bold text-[var(--text-primary)]">
               {activeSegment === 'OPEN' ? processedTrades.length : `${summaryStats.winRate.toFixed(0)}%`}
            </h3>
            <span className="mt-2 inline-flex rounded-full border border-blue-500/20 bg-blue-500/15 px-3 py-1 text-caption font-bold text-blue-600 dark:text-blue-300">
               {activeSegment === 'OPEN'
                  ? `${processedTrades.length === 1 ? '1 open lot' : `${processedTrades.length} open lots`} · separate entry prices stay separate`
                  : `${processedTrades.length === 1 ? '1 closed lot' : `${processedTrades.length} closed lots`} · broker executions and other-broker records`}
            </span>
         </div>
      </div>

      <div className="flex items-center justify-between shrink-0">
         <div className="flex items-center space-x-4">
            <button onClick={() => { setActiveSegment('OPEN'); setSelectedIds([]); }} className={`px-8 py-3 rounded-2xl text-caption transition-all ${activeSegment === 'OPEN' ? 'bg-blue-600 text-white shadow-xl shadow-blue-500/20' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}>Open Positions</button>
            <button onClick={() => { setActiveSegment('CLOSED'); setSelectedIds([]); }} className={`px-8 py-3 rounded-2xl text-caption transition-all ${activeSegment === 'CLOSED' ? 'bg-blue-600 text-white shadow-xl' : 'text-[var(--text-muted)] hover:text-[var(--text-secondary)]'}`}>Closed History</button>
         </div>
         {selectedIds.length > 0 && <button onClick={handleBulkDelete} className="flex items-center space-x-2 px-6 py-3 bg-rose-500/10 text-rose-400 rounded-2xl text-caption border border-rose-500/20 hover:bg-rose-600 hover:text-white transition-all"><Trash2 className="h-3 w-3" /><span>Delete ({selectedIds.length})</span></button>}
      </div>

      {processedTrades.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center min-h-[300px] bg-[var(--bg-secondary)] rounded-[2.5rem] border border-[var(--border-primary)] border-dashed shadow-xl p-12 text-center">
           <BookOpen className="h-12 w-12 text-[var(--text-muted)] mb-4 opacity-40" />
           <h3 className="text-lg font-bold text-[var(--text-primary)] mb-2">{activeSegment === 'OPEN' ? 'Add your first trade plan' : 'No completed trades yet'}</h3>
           <p className="text-xs font-bold text-[var(--text-muted)] uppercase tracking-wider max-w-md mb-6">
              {activeSegment === 'OPEN'
                ? 'Start with the stock, entry price and quantity. Add a target, risk level and note when you have them.'
                : 'Close an open position to build your review history.'}
           </p>
           <button onClick={() => setShowAddModal(true)} className="px-8 py-4 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-[2rem] text-xs font-bold uppercase tracking-[0.2em] shadow-2xl shadow-blue-500/20 hover:from-blue-500 hover:to-indigo-500 transition-all active:scale-95 flex items-center space-x-2">
              <Plus className="h-4 w-4" />
              <span>Add first trade</span>
           </button>
        </div>
      )}

      {processedTrades.length > 0 && (<div className="hidden md:flex flex-1 flex flex-col min-h-0 bg-[var(--bg-secondary)] rounded-[2.5rem] border border-[var(--border-primary)] shadow-xl overflow-hidden relative">
         <div className="flex-1 overflow-auto custom-scrollbar">
            <table className="w-full text-left border-collapse">
               <thead>
                  <tr className="bg-[var(--bg-secondary)] text-caption text-[var(--text-muted)] uppercase tracking-wider border-b border-[var(--border-primary)] sticky top-0 z-10">
                     <th className="px-6 py-4 w-10"><button onClick={() => { if (selectedIds.length === processedTrades.length) setSelectedIds([]); else setSelectedIds(processedTrades.map(t => t.id!).filter(Boolean)); }} className="text-[var(--text-tertiary)]">{selectedIds.length === processedTrades.length && processedTrades.length > 0 ? <CheckSquare className="h-4 w-4 text-blue-400" /> : <Square className="h-4 w-4" />}</button></th>
                     <th className="px-4 py-4 cursor-pointer" onClick={() => handleSort('symbol')}>Instrument {SortIcon('symbol')}</th>
                     {activeSegment === 'OPEN' ? (
                       <>
                         <th className="px-4 py-4 cursor-pointer" onClick={() => handleSort('entry_date')}>Open {SortIcon('entry_date')}</th>
                         <th className="px-4 py-4 text-center">Qty</th>
                         <th className="px-4 py-4 text-center cursor-pointer" onClick={() => handleSort('level')}>Level {SortIcon('level')}</th>
                         <th className="px-4 py-4 text-right">Avg Price</th>
                         <th className="px-4 py-4 text-right text-blue-400">CMP</th>
                         <th className="px-4 py-4 text-right cursor-pointer" onClick={() => handleSort('pnl')}>Unrealized P&amp;L {SortIcon('pnl')}</th>
                         <th className="px-4 py-4 text-right cursor-pointer" onClick={() => handleSort('pnlPer')}>Return % {SortIcon('pnlPer')}</th>
                         <th className="px-4 py-4 text-right cursor-pointer" onClick={() => handleSort('gap')}>Objective/Gap {SortIcon('gap')}</th>
                       </>
                     ) : (
                       <>
                         <th className="px-4 py-4 cursor-pointer" onClick={() => handleSort('entry_date')}>Open Date {SortIcon('entry_date')}</th>
                         <th className="px-4 py-4 text-center">Qty</th>
                         <th className="px-4 py-4 text-right">Open Price</th>
                         <th className="px-4 py-4 cursor-pointer" onClick={() => handleSort('exit_date')}>Close Date {SortIcon('exit_date')}</th>
                         <th className="px-4 py-4 text-right">Close Price</th>
                         <th className="px-4 py-4 text-right cursor-pointer" onClick={() => handleSort('pnl')}>Realized P&amp;L {SortIcon('pnl')}</th>
                         <th className="px-4 py-4 text-center cursor-pointer" onClick={() => handleSort('days')}>Days {SortIcon('days')}</th>
                         <th className="px-4 py-4 text-right cursor-pointer" onClick={() => handleSort('pnlPer')}>% Gain {SortIcon('pnlPer')}</th>
                         <th className="px-4 py-4 text-right cursor-pointer" onClick={() => handleSort('annualGain')}>% Annual {SortIcon('annualGain')}</th>
                       </>
                     )}
                     <th className="px-6 py-4 text-center">Action</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-[var(--border-primary)] text-xs font-bold">
                  {processedTrades.map((t) => (
                      <tr key={t.id} className={`hover:bg-[var(--bg-secondary)] transition-colors group ${selectedIds.includes(t.id!) ? 'bg-blue-500/10' : ''}`}>
                         <td className="px-6 py-3"><button onClick={() => setSelectedIds(prev => prev.includes(t.id!) ? prev.filter(x => x !== t.id!) : [...prev, t.id!])} className={selectedIds.includes(t.id!) ? 'text-blue-400' : 'text-[var(--text-tertiary)]'}>{selectedIds.includes(t.id!) ? <CheckSquare className="h-4 w-4 text-blue-400" /> : <Square className="h-4 w-4" />}</button></td>
                         <td className="px-4 py-3">
                            <div className="flex flex-col uppercase tracking-tighter relative group/item">
                               <div className="flex items-center space-x-2">
                                   <span className="text-[var(--text-primary)] font-bold">{t.symbol}</span>
                                   <Link to={`/charts?symbol=${t.symbol}&return=/trade-journal`} className="opacity-0 group-hover:opacity-100 transition-all p-1 hover:bg-[var(--bg-tertiary)] rounded text-[var(--text-tertiary)]" title="Open in Charts Terminal"><BarChart3 className="h-2.5 w-2.5" /></Link>
                                   <button onClick={() => handleShareTrade(t)} className="opacity-0 group-hover:opacity-100 transition-all p-1 hover:bg-[var(--bg-tertiary)] rounded text-[var(--text-tertiary)]" title="Share Trade"><Share2 className="h-2.5 w-2.5" /></button>
                               </div>
                               <span className="text-xs text-[var(--text-tertiary)]">{t.strategy}</span>
                            </div>
                         </td>
                         {activeSegment === 'OPEN' ? (
                           <>
                             <td className="px-4 py-3 text-[var(--text-muted)] font-bold">{t.entry_date}</td>
                             <td className="px-4 py-3 text-center text-[var(--text-primary)]">{t.quantity}</td>
                             <td className="px-4 py-3 text-center"><span className={`px-2 py-0.5 rounded-lg text-caption border ${t.level === 'A' ? 'bg-blue-600 text-white' : t.level === 'B' ? 'bg-amber-600 text-white' : t.level === 'C' ? 'bg-indigo-600 text-white' : 'bg-[var(--bg-primary)] text-[var(--text-primary)] border-[var(--border-primary)]'}`}>{t.level}</span></td>
                             <td className="px-4 py-3 text-right text-[var(--text-secondary)]">₹{t.entry_price.toLocaleString()}</td>
                             <td className="px-4 py-3 text-right font-bold text-blue-400">₹{t.cmp.toLocaleString()}</td>
                             <td className={`${t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'} px-4 py-3 text-right`}>{t.pnl >= 0 ? '+' : '-'}₹{Math.abs(t.pnl).toLocaleString()}</td>
                             <td className={`${t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'} px-4 py-3 text-right`}>{t.pnl >= 0 ? '+' : ''}{t.pnlPer.toFixed(2)}%</td>
                             <td className="px-4 py-3 text-right"><div className="flex flex-col items-end"><span className="text-[var(--text-muted)]">₹{t.targetVal.toLocaleString()}</span><span className={`${t.gap > 0 ? 'text-orange-400' : 'text-emerald-400'} text-xs`}>{t.gap > 0 ? `${t.gap.toFixed(1)}% Gap` : 'OBJ REACHED'}</span></div></td>
                           </>
                         ) : (
                           <>
                             <td className="px-4 py-3 text-[var(--text-muted)] font-bold">{t.entry_date}</td>
                             <td className="px-4 py-3 text-center text-[var(--text-primary)]">{t.quantity}</td>
                             <td className="px-4 py-3 text-right text-[var(--text-secondary)]">₹{t.entry_price.toLocaleString()}</td>
                             <td className="px-4 py-3 text-right text-[var(--text-muted)] font-bold">{t.exit_date}</td>
                             <td className="px-4 py-3 text-right text-[var(--text-primary)]">₹{t.exit_price?.toLocaleString() || '-'}</td>
                             <td className={`${t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'} px-4 py-3 text-right font-bold`}>{t.pnl >= 0 ? '+' : '-'}₹{Math.abs(t.pnl).toLocaleString()}</td>
                             <td className="px-4 py-3 text-center text-[var(--text-muted)]">{t.days}</td>
                             <td className={`${t.pnl >= 0 ? 'text-emerald-400' : 'text-rose-400'} px-4 py-3 text-right`}>{t.pnl >= 0 ? '+' : ''}{t.pnlPer.toFixed(2)}%</td>
                             <td className={`${t.annualGain >= 0 ? 'text-blue-400' : 'text-rose-400'} px-4 py-3 text-right`}>{t.annualGain >= 0 ? '+' : ''}{t.annualGain.toFixed(0)}%</td>
                           </>
                         )}
                         <td className="px-6 py-3 text-center"><div className="flex items-center justify-center space-x-1">{activeSegment === 'OPEN' ? <><button onClick={() => openEditTrade(t)} className="p-1 bg-blue-500/10 text-blue-400 rounded hover:bg-blue-600 hover:text-white transition-all" title="Edit open lot"><Pencil className="h-3.5 w-3.5" /></button><button onClick={() => { setCloseTradeData({ exit_price: String(t.cmp), quantity_to_close: String(t.quantity), notes: 'Target Hit' }); setShowCloseModal(t); }} className="p-1 bg-emerald-500/10 text-emerald-400 rounded hover:bg-emerald-600 hover:text-white transition-all" title="Close lot"><CheckCircle2 className="h-3.5 w-3.5" /></button></> : usePaperMode ? <button onClick={() => { if(window.confirm('Re-open?')) {
        const paperId = (t as any).paperId;
        if (paperId) { updatePaperTrade(paperId, { status: 'OPEN', exit_price: undefined, exit_date: undefined }); toast.success(`${t.symbol} re-opened in Paper Trading ledger!`); }
      } }} className="p-1 bg-blue-500/10 text-blue-400 rounded hover:bg-blue-600 hover:text-white transition-all"><RotateCcw className="h-3.5 w-3.5" /></button> : <button onClick={() => handleReopenTrade(t)} className="p-1 bg-blue-500/10 text-blue-400 rounded hover:bg-blue-600 hover:text-white transition-all" title="Re-open trade"><RotateCcw className="h-3.5 w-3.5" /></button>} {usePaperMode && (t as any).paperId ? <button onClick={() => { if(window.confirm('Delete paper trade?')) { deletePaperTrade((t as any).paperId); } }} className="p-1 bg-[var(--bg-secondary)] text-[var(--text-tertiary)] rounded hover:bg-red-600 hover:text-white transition-all"><Trash2 className="h-3.5 w-3.5" /></button> : <button onClick={() => handleDeleteTrade(t)} className="p-1 bg-[var(--bg-secondary)] text-[var(--text-tertiary)] rounded hover:bg-red-600 hover:text-white transition-all" title="Delete trade"><Trash2 className="h-3.5 w-3.5" /></button>}</div></td>
                      </tr>
                  ))}
               </tbody>
            </table>
         </div>
      </div>)}

      {/* Mobile Positions / History Card List */}
      {processedTrades.length > 0 && (<div className="md:hidden space-y-3 px-2 flex-1 overflow-auto py-2 custom-scrollbar">
         {processedTrades.map((t) => {
            const isGain = t.pnl >= 0;
            return (
              <div
                 key={t.id}
                 className="bg-[var(--bg-secondary)] rounded-[1.25rem] border border-[var(--border-primary)]/80 shadow-md shadow-[var(--bg-primary)] p-4 space-y-3 animate-in fade-in duration-250"
              >
                 {/* Card Header */}
                 <div className="flex justify-between items-start">
                    <div className="flex flex-col">
                       <div className="flex items-center space-x-2">
                           <span className="text-sm font-bold text-[var(--text-primary)] tracking-tight font-mono uppercase">{t.symbol}</span>
                           <Link to={`/charts?symbol=${t.symbol}&return=/trade-journal`} className="p-1 hover:bg-[var(--bg-tertiary)] rounded text-[var(--text-tertiary)]" title="Open in Charts Terminal"><BarChart3 className="h-3 w-3" /></Link>
                          {activeSegment === 'OPEN' && (
                             <span className={`px-1.5 py-0.5 rounded-[0.25rem] text-[6.5px] font-bold border tracking-wider leading-none ${
                                t.level === 'A' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                                t.level === 'B' ? 'bg-amber-500/10 text-amber-400 border-amber-500/20' :
                                t.level === 'C' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                                'bg-[var(--bg-secondary)] text-[var(--text-secondary)] border-[var(--border-secondary)]'
                             }`}>
                                L-{t.level}
                             </span>
                          )}
                       </div>
                       <span className="text-[7.5px] font-bold text-[var(--text-muted)] uppercase tracking-wider mt-1">{t.strategy}</span>
                    </div>

                    <div className="text-right flex flex-col items-end">
                       <span className="mb-1 text-[8px] font-bold uppercase tracking-wider text-[var(--text-muted)]">{activeSegment === 'OPEN' ? 'Unrealized P&L · CMP' : 'Realized P&L'}</span>
                       <span className={`text-sm font-bold font-mono ${isGain ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isGain ? '+' : '-'}₹{Math.abs(t.pnl).toLocaleString()}
                       </span>
                       <span className={`text-[8.5px] font-bold font-mono mt-0.5 ${isGain ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isGain ? '+' : ''}{t.pnlPer.toFixed(2)}%
                       </span>
                    </div>
                 </div>

                 {/* Metrics Grid */}
                 <div className="grid grid-cols-2 gap-2 bg-[var(--bg-secondary)]/50 p-3 rounded-[0.75rem] border border-[var(--border-primary)]/50 text-xs font-semibold text-[var(--text-secondary)]">
                    {activeSegment === 'OPEN' ? (
                       <>
                          <div className="flex justify-between">
                             <span className="text-[var(--text-muted)] uppercase text-caption tracking-wider">Qty:</span>
                             <span className="font-bold font-mono text-[var(--text-primary)]">{t.quantity}</span>
                          </div>
                          <div className="flex justify-between">
                             <span className="text-[var(--text-muted)] uppercase text-caption tracking-wider">Entry:</span>
                             <span className="font-bold font-mono text-[var(--text-primary)]">₹{t.entry_price.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                             <span className="text-[var(--text-muted)] uppercase text-caption tracking-wider">CMP:</span>
                             <span className="font-bold font-mono text-blue-400">₹{t.cmp.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                             <span className="text-[var(--text-muted)] uppercase text-caption tracking-wider">Target:</span>
                             <span className="font-bold font-mono text-[var(--text-primary)]">₹{t.targetVal.toLocaleString()}</span>
                          </div>
                       </>
                    ) : (
                       <>
                          <div className="flex justify-between">
                             <span className="text-[var(--text-muted)] uppercase text-caption tracking-wider">Qty:</span>
                             <span className="font-bold font-mono text-[var(--text-primary)]">{t.quantity}</span>
                          </div>
                          <div className="flex justify-between">
                             <span className="text-[var(--text-muted)] uppercase text-caption tracking-wider">Hold Days:</span>
                             <span className="font-bold font-mono text-[var(--text-primary)]">{t.days} Days</span>
                          </div>
                          <div className="flex justify-between">
                             <span className="text-[var(--text-muted)] uppercase text-caption tracking-wider">Open Price:</span>
                             <span className="font-bold font-mono text-[var(--text-primary)]">₹{t.entry_price.toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between">
                             <span className="text-[var(--text-muted)] uppercase text-caption tracking-wider">Close Price:</span>
                             <span className="font-bold font-mono text-[var(--text-primary)]">₹{t.exit_price?.toLocaleString() || '-'}</span>
                          </div>
                       </>
                    )}
                 </div>

                 {/* Date & Actions row */}
                 <div className="flex items-center justify-between text-xs text-[var(--text-muted)] pt-1">
                    <div>
                       {activeSegment === 'OPEN' ? (
                          <span>Opened: <strong className="text-[var(--text-secondary)]">{t.entry_date}</strong></span>
                       ) : (
                          <span>Period: <strong className="text-[var(--text-secondary)]">{t.entry_date} - {t.exit_date}</strong></span>
                       )}
                    </div>

                    <div className="flex items-center space-x-1.5">
                       <button
                          onClick={() => handleShareTrade(t)}
                          className="p-1.5 bg-[var(--bg-secondary)] text-[var(--text-muted)] border border-[var(--border-primary)] rounded-lg hover:bg-[var(--bg-tertiary)]"
                       >
                          <Share2 className="h-3.5 w-3.5" />
                       </button>

                       {activeSegment === 'OPEN' ? (
                          <><button
                             onClick={() => openEditTrade(t)}
                             className="px-2.5 py-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-lg text-[8.5px] font-bold uppercase tracking-wider flex items-center gap-1 hover:bg-blue-600 hover:text-white"
                          >
                             <Pencil className="h-3 w-3" /> Edit
                          </button><button
                             onClick={() => { setCloseTradeData({ exit_price: String(t.cmp), quantity_to_close: String(t.quantity), notes: 'Target Hit' }); setShowCloseModal(t); }}
                             className="px-2.5 py-1.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 rounded-lg text-[8.5px] font-bold uppercase tracking-wider flex items-center gap-1 hover:bg-emerald-600 hover:text-white"
                          >
                             <CheckCircle2 className="h-3 w-3" /> Close
                          </button></>
                       ) : (
                          <button
                             onClick={() => handleReopenTrade(t)}
                              className="p-1.5 bg-blue-500/10 text-blue-400 border border-blue-500/20 rounded-lg hover:bg-blue-600 hover:text-white"
                           >
                              <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                       )}

                       <button
                          onClick={() => handleDeleteTrade(t)}
                          className="p-1.5 bg-rose-50 text-rose-600 border border-rose-100 rounded-lg hover:bg-rose-600 hover:text-white"
                        >
                           <Trash2 className="h-3.5 w-3.5" />
                       </button>
                    </div>
                 </div>
              </div>
            );
         })}
      </div>)}

      {showAddModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-[var(--bg-primary)]/60 backdrop-blur-md animate-in fade-in duration-300">
          <div className="bg-[var(--bg-secondary)] w-full max-w-xl rounded-[2.5rem] shadow-2xl overflow-hidden animate-in zoom-in-95 duration-300">
             <div className="p-8 border-b border-[var(--border-primary)] flex items-center justify-between bg-[var(--bg-secondary)]/30">
                <div className="space-y-1">
                   <h3 className="text-xl font-bold text-[var(--text-primary)] uppercase tracking-tighter italic">New Research Note</h3>
                   <p className="text-xs font-bold text-[var(--text-muted)]">Add a trade plan</p>
                </div>
                <button onClick={() => setShowAddModal(false)} className="p-2 text-[var(--text-tertiary)] hover:text-[var(--text-secondary)] hover:bg-[var(--bg-tertiary)] rounded-full transition-all"><X className="h-6 w-6" /></button>
             </div>

             <form onSubmit={handleAddTrade} className="p-8 space-y-6 text-left max-h-[70vh] overflow-y-auto custom-scrollbar">
                <div className="grid grid-cols-2 gap-x-6 gap-y-6">
                   <div className="col-span-2 relative">
                      <label htmlFor="trade-symbol" className="text-caption text-[var(--text-muted)] uppercase tracking-wider ml-1 mb-2 block">Stock Symbol</label>
                      <div className="relative">
                      <Search aria-hidden="true" className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--text-muted)] pointer-events-none" />
                      <input
                        id="trade-symbol"
                        type="text"
                        role="combobox"
                        aria-autocomplete="list"
                        aria-expanded={showSymbolResults}
                        aria-controls="trade-symbol-results"
                        aria-activedescendant={showSymbolResults && filteredTradeSymbols[activeSymbolIndex] ? `trade-symbol-${filteredTradeSymbols[activeSymbolIndex]}` : undefined}
                        autoComplete="off"
                        required
                        placeholder="Search RELIANCE, TCS, INFY…"
                        value={symbolSearch}
                        onFocus={() => setShowSymbolResults(true)}
                        onBlur={() => window.setTimeout(() => setShowSymbolResults(false), 150)}
                        onChange={(e) => {
                          const val = e.target.value.toUpperCase().replace(/[^A-Z0-9&.-]/g, '');
                          setSymbolSearch(val);
                          setNewTrade(prev => ({ ...prev, symbol: TRADE_SYMBOLS.includes(val) ? val : '' }));
                          setActiveSymbolIndex(0);
                          setShowSymbolResults(true);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowDown') {
                            e.preventDefault();
                            setShowSymbolResults(true);
                            setActiveSymbolIndex(i => Math.min(i + 1, filteredTradeSymbols.length - 1));
                          } else if (e.key === 'ArrowUp') {
                            e.preventDefault();
                            setActiveSymbolIndex(i => Math.max(i - 1, 0));
                          } else if (e.key === 'Enter' && showSymbolResults && filteredTradeSymbols[activeSymbolIndex]) {
                            e.preventDefault();
                            selectTradeSymbol(filteredTradeSymbols[activeSymbolIndex]);
                          } else if (e.key === 'Escape') {
                            setShowSymbolResults(false);
                          }
                        }}
                        className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl pl-12 pr-6 py-4 text-sm font-bold focus:border-blue-600 transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 shadow-inner"
                      />
                      {showSymbolResults && (
                        <div id="trade-symbol-results" role="listbox" className="absolute z-30 left-0 right-0 top-[calc(100%+0.5rem)] max-h-60 overflow-y-auto rounded-2xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-2 shadow-2xl">
                          {filteredTradeSymbols.length ? filteredTradeSymbols.map((stockSymbol, index) => (
                            <button
                              id={`trade-symbol-${stockSymbol}`}
                              role="option"
                              aria-selected={newTrade.symbol === stockSymbol}
                              type="button"
                              key={stockSymbol}
                              onMouseDown={(e) => e.preventDefault()}
                              onMouseEnter={() => setActiveSymbolIndex(index)}
                              onClick={() => selectTradeSymbol(stockSymbol)}
                              className={`flex w-full items-center justify-between rounded-xl px-4 py-3 text-left text-sm font-bold transition-colors ${index === activeSymbolIndex ? 'bg-blue-600 text-white' : 'text-[var(--text-primary)] hover:bg-[var(--bg-tertiary)]'}`}
                            >
                              <span>{stockSymbol}</span>
                              {newTrade.symbol === stockSymbol && <Check className="h-4 w-4" aria-hidden="true" />}
                            </button>
                          )) : <p className="px-4 py-5 text-center text-xs text-[var(--text-muted)]">No supported stock found. Try another symbol.</p>}
                        </div>
                      )}
                      </div>
                      <p className="mt-2 text-[10px] text-[var(--text-muted)]">Type a few letters, then select one of {TRADE_SYMBOLS.length} supported stocks.</p>
                   </div>

                   <div>
<label className="text-caption text-[var(--text-muted)] uppercase tracking-wider ml-1 mb-2 block">Entry Price</label>
                       <input
                         type="number"
                         step="0.05"
                         required
                         placeholder="0.00"
                        value={newTrade.entry_price}
                        onChange={(e) => setNewTrade({...newTrade, entry_price: e.target.value})}
                        className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold focus:border-blue-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner"
                      />
                   </div>

                   <div>
                      <label className="text-caption text-[var(--text-muted)] uppercase tracking-wider ml-1 mb-2 block">Quantity</label>
                      <input
                        type="number"
                        required
                        placeholder="0"
                        value={newTrade.quantity}
                        onChange={(e) => setNewTrade({...newTrade, quantity: e.target.value})}
                        className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold focus:border-blue-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner"
                      />
                   </div>

                   <div>
                      <label className="text-caption text-[var(--text-muted)] uppercase tracking-wider ml-1 mb-2 block">Target Price (Optional)</label>
                      <input
                        type="number"
                        step="0.05"
                        placeholder="Defaults to Open * 1.25"
                        value={newTrade.target_price}
                        onChange={(e) => setNewTrade({...newTrade, target_price: e.target.value})}
                        className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold focus:border-blue-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner"
                      />
                   </div>

                   <div>
                      <label className="text-caption text-[var(--text-muted)] uppercase tracking-wider ml-1 mb-2 block">Stop Loss (Optional)</label>
                      <input
                        type="number"
                        step="0.05"
                        placeholder="Risk Guard level"
                        value={newTrade.stop_loss}
                        onChange={(e) => setNewTrade({...newTrade, stop_loss: e.target.value})}
                        className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold focus:border-blue-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner"
                      />
                   </div>

                   <div>
                      <label className="text-caption text-[var(--text-muted)] uppercase tracking-wider ml-1 mb-2 block">Open Level</label>
                      <select
                        value={newTrade.level}
                        onChange={(e) => setNewTrade({...newTrade, level: e.target.value})}
                        className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold appearance-none focus:border-blue-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner"
                      >
                         <option value="A">Level A (Primary)</option>
                         <option value="B">Level B (Secondary)</option>
                         <option value="C">Level C (Tertiary)</option>
                         <option value="D">Level D (Objective Zone)</option>
                      </select>
                   </div>

                   <div>
                      <label className="text-caption text-[var(--text-muted)] uppercase tracking-wider ml-1 mb-2 block">Open Date</label>
                      <input
                        type="date"
                        required
                        value={newTrade.entry_date}
                        onChange={(e) => setNewTrade({...newTrade, entry_date: e.target.value})}
                        className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold focus:border-blue-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner"
                      />
                   </div>

                   <div className="col-span-2">
                      <label className="text-caption text-[var(--text-muted)] uppercase tracking-wider ml-1 mb-2 block">Matrix Strategy</label>
                      <select
                        value={newTrade.strategy}
                        onChange={(e) => setNewTrade({...newTrade, strategy: e.target.value})}
                        className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold appearance-none focus:border-blue-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner"
                      >
                         {STRATEGIES.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}
                      </select>
                   </div>

                   <div className="col-span-2">
                      <label className="text-caption text-[var(--text-muted)] uppercase tracking-wider ml-1 mb-2 block">Transaction Notes</label>
                      <textarea
                        placeholder="Log strategy details, logic parameters, or observations..."
                        value={newTrade.notes}
                        onChange={(e) => setNewTrade({...newTrade, notes: e.target.value})}
                        rows={3}
                        className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold focus:border-blue-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner font-sans resize-none"
                      />
                   </div>
                </div>

                <button type="button" onClick={() => handleAddTrade()} className="w-full py-5 bg-gradient-to-r from-blue-600 to-indigo-600 text-white rounded-[2rem] text-xs font-bold uppercase tracking-[0.2em] shadow-2xl shadow-blue-500/20 transition-all active:scale-95 hover:from-blue-500 hover:to-indigo-500 mt-4">
                   Save trade plan
                </button>
             </form>
          </div>
        </div>
      )}

      {showEditModal && (
        <div className="fixed inset-0 z-[210] flex items-center justify-center p-4 bg-[var(--bg-primary)]/70 backdrop-blur-md">
          <div className="w-full max-w-2xl rounded-[2rem] border border-[var(--border-primary)] bg-[var(--bg-secondary)] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[var(--border-primary)] p-6">
              <div><h3 className="text-xl font-bold text-[var(--text-primary)]">Edit open lot</h3><p className="mt-1 text-xs text-[var(--text-muted)]">Update this entry without changing other lots for the same stock.</p></div>
              <button type="button" onClick={() => setShowEditModal(null)} className="rounded-full p-2 text-[var(--text-muted)] hover:bg-[var(--bg-tertiary)]"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); handleSaveEdit(); }} className="grid max-h-[75vh] grid-cols-1 gap-4 overflow-y-auto p-6 sm:grid-cols-2">
              <label className="text-xs font-bold text-[var(--text-muted)]">Stock symbol<input required value={editTradeData.symbol} onChange={e => setEditTradeData({...editTradeData, symbol:e.target.value.toUpperCase().replace(/[^A-Z0-9&.-]/g,'')})} className="mt-2 w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-blue-500" /></label>
              <label className="text-xs font-bold text-[var(--text-muted)]">Entry date<input type="date" required value={editTradeData.entry_date} onChange={e => setEditTradeData({...editTradeData, entry_date:e.target.value})} className="mt-2 w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-blue-500" /></label>
              <label className="text-xs font-bold text-[var(--text-muted)]">Entry price<input type="number" min="0.01" step="0.0001" required value={editTradeData.entry_price} onChange={e => setEditTradeData({...editTradeData, entry_price:e.target.value})} className="mt-2 w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-blue-500" /></label>
              <label className="text-xs font-bold text-[var(--text-muted)]">Quantity<input type="number" min="1" step="1" required value={editTradeData.quantity} onChange={e => setEditTradeData({...editTradeData, quantity:e.target.value})} className="mt-2 w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-blue-500" /></label>
              <label className="text-xs font-bold text-[var(--text-muted)]">Level<select value={editTradeData.level} onChange={e => setEditTradeData({...editTradeData, level:e.target.value})} className="mt-2 w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-blue-500">{['A','B','C','D'].map(level => <option key={level} value={level}>Level {level}</option>)}</select></label>
              <label className="text-xs font-bold text-[var(--text-muted)]">Strategy<select value={editTradeData.strategy} onChange={e => setEditTradeData({...editTradeData, strategy:e.target.value})} className="mt-2 w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-blue-500"><option value="">Not assigned</option>{STRATEGIES.map(s => <option key={s.id} value={s.name}>{s.name}</option>)}</select></label>
              <label className="text-xs font-bold text-[var(--text-muted)]">Target price<input type="number" min="0" step="0.01" value={editTradeData.target_price} onChange={e => setEditTradeData({...editTradeData, target_price:e.target.value})} className="mt-2 w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-blue-500" /></label>
              <label className="text-xs font-bold text-[var(--text-muted)]">Stop loss<input type="number" min="0" step="0.01" value={editTradeData.stop_loss} onChange={e => setEditTradeData({...editTradeData, stop_loss:e.target.value})} className="mt-2 w-full rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-blue-500" /></label>
              <label className="text-xs font-bold text-[var(--text-muted)] sm:col-span-2">Notes<textarea rows={3} value={editTradeData.notes} onChange={e => setEditTradeData({...editTradeData, notes:e.target.value})} className="mt-2 w-full resize-none rounded-xl border border-[var(--border-primary)] bg-[var(--bg-primary)] px-4 py-3 text-[var(--text-primary)] outline-none focus:border-blue-500" /></label>
              <div className="flex justify-end gap-3 sm:col-span-2"><button type="button" disabled={isSavingEdit} onClick={() => setShowEditModal(null)} className="rounded-xl bg-[var(--bg-tertiary)] px-5 py-3 text-xs font-bold text-[var(--text-secondary)]">Cancel</button><button type="submit" disabled={isSavingEdit} className="rounded-xl bg-blue-600 px-6 py-3 text-xs font-bold text-white disabled:opacity-60">{isSavingEdit ? 'Saving…' : 'Save changes'}</button></div>
            </form>
          </div>
        </div>
      )}

      {showCloseModal && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-[var(--bg-primary)]/60 backdrop-blur-md animate-in fade-in duration-300">
           <div className="bg-[var(--bg-secondary)] w-full max-w-md rounded-[2.5rem] shadow-2xl p-8 animate-in zoom-in-95 duration-300">
              <h3 className="text-xl font-bold text-[var(--text-primary)] mb-2">Close {showCloseModal.symbol}</h3><p className="mb-6 text-xs text-[var(--text-muted)]">Record the actual exit to move this trade into your review history.</p>
              <form onSubmit={handleConfirmClose} className="space-y-6 text-left">
                 <div>
                    <label className="text-caption text-[var(--text-muted)] uppercase ml-1 mb-2 block">Exit Price</label>
                    <input type="number" min="0.05" step="0.05" required value={closeTradeData.exit_price} onChange={(e) => setCloseTradeData({...closeTradeData, exit_price: e.target.value})} className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold focus:border-emerald-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner" />
                 </div>
                 <div>
                    <label className="text-caption text-[var(--text-muted)] uppercase ml-1 mb-2 block">Quantity to Close</label>
                    <input type="number" min="1" max={showCloseModal.quantity} step="1" required value={closeTradeData.quantity_to_close} onChange={(e) => setCloseTradeData({...closeTradeData, quantity_to_close: e.target.value})} className="w-full bg-[var(--bg-secondary)] border-2 border-[var(--border-primary)] rounded-2xl px-6 py-4 text-sm font-bold focus:border-emerald-600 focus:bg-[var(--bg-secondary)] transition-all outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:outline-none shadow-inner" />
                    <p className="mt-2 text-[10px] text-[var(--text-muted)]">Available to close: {showCloseModal.quantity} shares</p>
                 </div>
                 <div className="flex space-x-3 mt-8">
                    <button type="button" disabled={isSavingExit} onClick={() => setShowCloseModal(null)} className="flex-1 py-4 bg-[var(--bg-tertiary)] text-[var(--text-muted)] rounded-2xl text-xs font-bold uppercase hover:bg-slate-200 transition-all disabled:opacity-50">Cancel</button>
                    <button type="button" disabled={isSavingExit} onClick={() => handleConfirmClose()} className="flex-[2] py-4 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white rounded-2xl text-xs font-bold uppercase shadow-lg shadow-emerald-500/20 hover:from-emerald-500 hover:to-emerald-600 transition-all active:scale-95 disabled:cursor-not-allowed disabled:opacity-60">{isSavingExit ? 'Saving…' : 'Save exit'}</button>
                 </div>
              </form>
           </div>
        </div>
      )}

    </div>
  );
};

export default TradeJournalPage;
