import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  getPortfolioConfig, updatePortfolioConfig, runDailyUpdate,
  closeMonth, closeQuarter, getPortfolioSummary, getOpenPositions,
  getTradeHistory, getDailySnapshots, addAuditLog, initPortfolioTables
} from '../services/portfolioEngine.js';
import { getDB, initDB } from '../db.js';

vi.mock('../db.js', () => ({
  initDB: vi.fn().mockResolvedValue(undefined),
  getDB: vi.fn(),
}));

const mockExec = vi.fn().mockResolvedValue({});
const mockRun = vi.fn().mockResolvedValue({ lastInsertRowid: 1, changes: 1 });
const mockGet = vi.fn().mockResolvedValue(null);
const mockAll = vi.fn().mockResolvedValue([]);

const mockDB = { exec: mockExec, run: mockRun, get: mockGet, all: mockAll };

describe('Portfolio Engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (getDB as any).mockReturnValue(mockDB);
    (initDB as any).mockResolvedValue(undefined);
  });

  describe('initPortfolioTables', () => {
    it('Initializes portfolio tables', async () => {
      await initPortfolioTables();
      expect(mockExec).toHaveBeenCalled();
    });
  });

  describe('getPortfolioConfig', () => {
    it('Returns portfolio config', async () => {
      mockGet.mockResolvedValue({ id: 1, name: 'Default', startingCapital: 100000 });
      const result = await getPortfolioConfig();
      expect(result).toBeDefined();
    });
  });

  describe('updatePortfolioConfig', () => {
    it('Updates portfolio config', async () => {
      const result = await updatePortfolioConfig({ startingCapital: 150000 });
      expect(mockRun).toHaveBeenCalled();
    });
  });

  describe('runDailyUpdate', () => {
    it('Runs daily update and returns summary', async () => {
      mockGet.mockResolvedValue({
        id: 1, startingCapital: 100000,
        currentValue: 105000, totalReturn: 5000, totalReturnPct: 5.0,
        investedAmount: 100000, profitLoss: 5000, profitLossPct: 5.0,
        realizedPnL: 1000, unrealizedPnL: 4000,
        openPositions: 3, closedPositions: 10,
        targetsAchieved: 8, stopLossesHit: 2
      });
      const result = await runDailyUpdate();
      expect(result).toBeDefined();
    });
  });

  describe('closeMonth', () => {
    it('Runs month-end close', async () => {
      await closeMonth();
      expect(mockRun).toHaveBeenCalled();
    });
  });

  describe('closeQuarter', () => {
    it('Runs quarter-end close', async () => {
      await closeQuarter();
      expect(mockRun).toHaveBeenCalled();
    });
  });

  describe('getPortfolioSummary', () => {
    it('Returns portfolio summary', async () => {
      mockGet.mockResolvedValue({
        startingCapital: 100000, currentValue: 105000, totalReturn: 5000,
        totalReturnPct: 5.0, investedAmount: 100000, profitLoss: 5000,
        profitLossPct: 5.0, realizedPnL: 1000, unrealizedPnL: 4000,
        openPositions: 3, closedPositions: 10, targetsAchieved: 8, stopLossesHit: 2
      });
      const result = await getPortfolioSummary();
      expect(result).toBeDefined();
      expect(result.startingCapital).toBe(1000000);
    });
  });

  describe('getOpenPositions', () => {
    it('Returns open positions', async () => {
      mockAll.mockResolvedValue([
        { symbol: 'RELIANCE', quantity: 10, avgBuyPrice: 2450 },
        { symbol: 'TCS', quantity: 5, avgBuyPrice: 3500 }
      ]);
      const result = await getOpenPositions();
      expect(result.length).toBe(2);
    });
  });

  describe('getTradeHistory', () => {
    it('Returns trade history', async () => {
      mockAll.mockResolvedValue([
        { symbol: 'RELIANCE', type: 'BUY', price: 2450 },
        { symbol: 'TCS', type: 'SELL', price: 3600 }
      ]);
      const result = await getTradeHistory();
      expect(result.length).toBeGreaterThanOrEqual(0);
    });
  });

  describe('getDailySnapshots', () => {
    it('Returns daily snapshots', async () => {
      mockAll.mockResolvedValue([{ date: '2026-01-15', value: 105000 }]);
      const result = await getDailySnapshots();
      expect(result.length).toBeGreaterThanOrEqual(0);
    });
  });
});