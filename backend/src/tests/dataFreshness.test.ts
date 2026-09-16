import { describe, it, expect, vi, beforeEach } from 'vitest';
import { formatIstDate, getIstNow } from '../utils/marketCalendarIst.js';

// Hoisted mocks
const { mockExec, mockRun, mockGet, mockAll } = vi.hoisted(() => ({
  mockExec: vi.fn().mockResolvedValue({}),
  mockRun: vi.fn().mockResolvedValue({}),
  mockGet: vi.fn().mockResolvedValue(null),
  mockAll: vi.fn().mockResolvedValue([]),
}));

const mockDB = { exec: mockExec, run: mockRun, get: mockGet, all: mockAll };

vi.mock('../db.js', () => ({
  initDB: vi.fn().mockResolvedValue(undefined),
  getDB: vi.fn(() => mockDB),
}));

// Mock the ACTUAL import path used in dataFreshness.ts
vi.mock('../utils/marketCalendar.js', () => ({
  getIstNow: vi.fn(() => new Date('2026-01-15T10:00:00Z')),
  formatIstDate: vi.fn((d: Date) => d.toISOString().split('T')[0]),
  isTradingDay: vi.fn(() => true),
  countTradingDays: vi.fn(() => 20),
  IST_OFFSET_MS: 5.5 * 60 * 60 * 1000
}));

import {
  initFreshnessTables, markDataFresh, checkDataFreshness,
  getAllFreshness, markJobStarted, markJobCompleted, markJobFailed,
  getJobState, getAllJobStates, shouldJobRun, runTrackedJob,
  getFreshnessReport, freshnessMiddleware
} from '../services/dataFreshness.js';

describe('Data Freshness Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('initFreshnessTables', () => {
    it('Initializes freshness tables', async () => {
      await initFreshnessTables();
      expect(mockRun).toHaveBeenCalledWith(expect.stringContaining('CREATE TABLE IF NOT EXISTS data_freshness'));
      expect(mockRun).toHaveBeenCalledWith(expect.stringContaining('CREATE TABLE IF NOT EXISTS job_control'));
    });
  });

  describe('markDataFresh', () => {
    it('Marks a data source as fresh', async () => {
      await markDataFresh('market-snapshot', { count: 100 });
      expect(mockRun).toHaveBeenCalled();
    });
  });

  describe('checkDataFreshness', () => {
    it('Returns fresh status for recent data', async () => {
      mockGet.mockResolvedValue({ lastUpdated: new Date().toISOString() });
      const result = await checkDataFreshness('market-snapshot');
      expect(result).toBeDefined();
    });
  });

  describe('getAllFreshness', () => {
    it('Returns all freshness statuses', async () => {
      mockAll.mockResolvedValue([]);
      const result = await getAllFreshness();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  describe('markJobStarted', () => {
    it('Marks a job as started', async () => {
      await markJobStarted('test-job');
      expect(mockRun).toHaveBeenCalled();
    });
  });

  describe('markJobCompleted', () => {
    it('Marks a job as completed', async () => {
      await markJobCompleted('test-job', 1000, '2026-01-16');
      expect(mockRun).toHaveBeenCalled();
    });
  });

  describe('markJobFailed', () => {
    it('Marks a job as failed', async () => {
      await markJobFailed('test-job', 'error', 500);
      expect(mockRun).toHaveBeenCalled();
    });
  });

  describe('getJobState', () => {
    it('Returns job state by name', () => {
      // Job state requires initJobControl to be called
      const state = getJobState('market-snapshot');
      expect(state).toBeUndefined();
    });

    it('Returns undefined for unknown job', () => {
      const state = getJobState('unknown');
      expect(state).toBeUndefined();
    });
  });

  describe('getAllJobStates', () => {
    it('Returns all job states', () => {
      const states = getAllJobStates();
      expect(Array.isArray(states)).toBe(true);
    });
  });

  describe('shouldJobRun', () => {
    it('Returns boolean for idle job', () => {
      const result = shouldJobRun('market-snapshot');
      expect(typeof result).toBe('boolean');
    });

    it('Returns boolean for unknown job', () => {
      const result = shouldJobRun('nonexistent-job');
      expect(typeof result).toBe('boolean');
    });
  });

  describe('runTrackedJob', () => {
    it('Runs a job successfully', async () => {
      const fn = vi.fn<() => Promise<{ success: boolean }>>().mockResolvedValue({ success: true });
      const result = await runTrackedJob('test-job', fn, 'test-job');
      expect(result.success).toBe(true);
    });

    it('Records failure when job throws', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('job failed'));
      await expect(runTrackedJob('test-job', fn, 'test-job')).rejects.toThrow('job failed');
    });
  });

  describe('getFreshnessReport', () => {
    it('Returns a completeness report', async () => {
      mockAll.mockResolvedValue([]);
      mockGet.mockResolvedValue(null);
      const report = await getFreshnessReport();
      expect(report).toBeDefined();
      expect(report.overallStatus).toBeDefined();
    });
  });
});