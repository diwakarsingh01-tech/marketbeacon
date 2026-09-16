/**
 * Centralized Data Freshness & Job Control System
 * Tracks data freshness across all endpoints, validates freshness, and controls job scheduling
 */

import { initDB, getDB } from '../db.js';
import { getIstNow, formatIstDate, isTradingDay, countTradingDays } from '../utils/marketCalendar.js';

export interface DataFreshnessConfig {
  maxAgeHours: number;
  warningAgeHours: number;
  criticalAgeHours: number;
}

export interface EndpointFreshness {
  endpoint: string;
  lastUpdated: string | null;
  ageHours: number;
  status: 'fresh' | 'stale' | 'critical' | 'unknown';
  expectedFrequency: string;
  lastCheck: string;
}

export interface JobControlState {
  jobName: string;
  lastRun: string | null;
  nextRun: string | null;
  status: 'idle' | 'running' | 'completed' | 'failed' | 'disabled';
  lastError: string | null;
  runCount: number;
  successCount: number;
  failureCount: number;
  avgDurationMs: number;
}

// Default freshness configs per endpoint type
const DEFAULT_FRESHNESS_CONFIGS: Record<string, DataFreshnessConfig> = {
  'market-snapshot': { maxAgeHours: 2, warningAgeHours: 1, criticalAgeHours: 4 },
  'alpha40': { maxAgeHours: 24, warningAgeHours: 12, criticalAgeHours: 48 },
  'signals': { maxAgeHours: 6, warningAgeHours: 3, criticalAgeHours: 12 },
  'analysis': { maxAgeHours: 4, warningAgeHours: 2, criticalAgeHours: 8 },
  'backtest': { maxAgeHours: 168, warningAgeHours: 72, criticalAgeHours: 336 }, // weekly
  'portfolio': { maxAgeHours: 2, warningAgeHours: 1, criticalAgeHours: 4 },
  'fundamentals': { maxAgeHours: 72, warningAgeHours: 48, criticalAgeHours: 168 }, // weekly
};

const DEFAULT_JOBS: JobControlState[] = [
  { jobName: 'market-snapshot-refresh', lastRun: null, nextRun: null, status: 'idle', lastError: null, runCount: 0, successCount: 0, failureCount: 0, avgDurationMs: 0 },
  { jobName: 'alpha40-precalc', lastRun: null, nextRun: null, status: 'idle', lastError: null, runCount: 0, successCount: 0, failureCount: 0, avgDurationMs: 0 },
  { jobName: 'signal-generation', lastRun: null, nextRun: null, status: 'idle', lastError: null, runCount: 0, successCount: 0, failureCount: 0, avgDurationMs: 0 },
  { jobName: 'portfolio-daily-update', lastRun: null, nextRun: null, status: 'idle', lastError: null, runCount: 0, successCount: 0, failureCount: 0, avgDurationMs: 0 },
  { jobName: 'fundamental-audit', lastRun: null, nextRun: null, status: 'idle', lastError: null, runCount: 0, successCount: 0, failureCount: 0, avgDurationMs: 0 },
  { jobName: 'audit-engine', lastRun: null, nextRun: null, status: 'idle', lastError: null, runCount: 0, successCount: 0, failureCount: 0, avgDurationMs: 0 },
];

let jobStates = new Map<string, JobControlState>();

/** Initialize freshness tracking tables */
export async function initFreshnessTables(): Promise<void> {
  const db = getDB();

  await db.run(`CREATE TABLE IF NOT EXISTS data_freshness (
      endpoint TEXT PRIMARY KEY,
      last_updated TEXT,
      last_check TEXT,
      status TEXT DEFAULT 'unknown',
      metadata TEXT
    )`);

  await db.run(`CREATE TABLE IF NOT EXISTS job_control (
      job_name TEXT PRIMARY KEY,
      last_run TEXT,
      next_run TEXT,
      status TEXT DEFAULT 'idle',
      last_error TEXT,
      run_count INTEGER DEFAULT 0,
      success_count INTEGER DEFAULT 0,
      failure_count INTEGER DEFAULT 0,
      avg_duration_ms INTEGER DEFAULT 0,
      metadata TEXT
    )`);

  // Load job states from DB
  const jobs = await db.all('SELECT * FROM job_control');
  for (const job of jobs) {
    jobStates.set(job.job_name, job);
  }

  // Add default jobs if not present
  for (const def of DEFAULT_JOBS) {
    if (!jobStates.has(def.jobName)) {
      jobStates.set(def.jobName, { ...def });
      await upsertJobState(def);
    }
  }

  console.log('[FRESHNESS] Initialized freshness tracking');
}

/** Upsert job state to database */
async function upsertJobState(job: JobControlState): Promise<void> {
  const db = getDB();
  await db.run(
    `INSERT OR REPLACE INTO job_control (job_name, last_run, next_run, status, last_error, run_count, success_count, failure_count, avg_duration_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [job.jobName, job.lastRun, job.nextRun, job.status, job.lastError, job.runCount, job.successCount, job.failureCount, job.avgDurationMs]
  );
}

/** Update last updated timestamp for an endpoint */
export async function markDataFresh(endpoint: string, metadata?: any): Promise<void> {
  const now = getIstNow();
  const db = getDB();
  const config = DEFAULT_FRESHNESS_CONFIGS[endpoint] || { maxAgeHours: 4, warningAgeHours: 2, criticalAgeHours: 8 };

  await db.run(
    `INSERT OR REPLACE INTO data_freshness (endpoint, last_updated, last_check, status, metadata)
     VALUES (?, ?, ?, ?, ?)`,
    [endpoint, formatIstDate(now), formatIstDate(now), 'fresh', JSON.stringify(metadata || {})]
  );

  console.log(`[FRESHNESS] ${endpoint} marked fresh at ${formatIstDate(now)}`);
}

/** Check freshness of an endpoint */
export async function checkDataFreshness(endpoint: string): Promise<EndpointFreshness> {
  const db = getDB();
  const row = await db.get('SELECT * FROM data_freshness WHERE endpoint = ?', [endpoint]);
  const config = DEFAULT_FRESHNESS_CONFIGS[endpoint] || { maxAgeHours: 4, warningAgeHours: 2, criticalAgeHours: 8 };

  if (!row || !row.last_updated) {
    return {
      endpoint,
      lastUpdated: null,
      ageHours: Infinity,
      status: 'unknown',
      expectedFrequency: `${config.maxAgeHours}h`,
      lastCheck: formatIstDate(getIstNow())
    };
  }

  const lastUpdated = new Date(row.last_updated);
  const now = getIstNow();
  const ageHours = (now.getTime() - lastUpdated.getTime()) / (1000 * 60 * 60);

  let status: EndpointFreshness['status'];
  if (ageHours <= config.warningAgeHours) status = 'fresh';
  else if (ageHours <= config.maxAgeHours) status = 'stale';
  else if (ageHours <= config.criticalAgeHours) status = 'critical';
  else status = 'critical';

  return {
    endpoint,
    lastUpdated: row.last_updated,
    ageHours: Math.round(ageHours * 10) / 10,
    status,
    expectedFrequency: `${config.maxAgeHours}h`,
    lastCheck: formatIstDate(now)
  };
}

/** Get freshness status for all tracked endpoints */
export async function getAllFreshness(): Promise<EndpointFreshness[]> {
  const db = getDB();
  const rows = await db.all('SELECT * FROM data_freshness');
  const results: EndpointFreshness[] = [];

  for (const row of rows) {
    const config = DEFAULT_FRESHNESS_CONFIGS[row.endpoint] || { maxAgeHours: 4, warningAgeHours: 2, criticalAgeHours: 8 };
    const lastUpdated = row.last_updated ? new Date(row.last_updated) : null;
    const now = getIstNow();
    const ageHours = lastUpdated ? (now.getTime() - lastUpdated.getTime()) / (1000 * 60 * 60) : Infinity;

    let status: EndpointFreshness['status'];
    if (ageHours <= config.warningAgeHours) status = 'fresh';
    else if (ageHours <= config.maxAgeHours) status = 'stale';
    else status = 'critical';

    results.push({
      endpoint: row.endpoint,
      lastUpdated: row.last_updated,
      ageHours: Math.round(ageHours * 10) / 10,
      status,
      expectedFrequency: `${config.maxAgeHours}h`,
      lastCheck: row.last_check || formatIstDate(now)
    });
  }

  // Add endpoints that have never been tracked
  for (const endpoint of Object.keys(DEFAULT_FRESHNESS_CONFIGS)) {
    if (!results.find(r => r.endpoint === endpoint)) {
      results.push(await checkDataFreshness(endpoint));
    }
  }

  return results.sort((a, b) => a.endpoint.localeCompare(b.endpoint));
}

/** Job Control Functions **/

/** Mark job as started */
export async function markJobStarted(jobName: string): Promise<void> {
  const now = formatIstDate(getIstNow());
  const state = jobStates.get(jobName) || {
    jobName, lastRun: null, nextRun: null, status: 'idle', lastError: null,
    runCount: 0, successCount: 0, failureCount: 0, avgDurationMs: 0
  };

  state.status = 'running';
  state.lastRun = now;
  state.runCount++;
  jobStates.set(jobName, state);

  const db = getDB();
  await db.run(
    `INSERT OR REPLACE INTO job_control (job_name, last_run, status, run_count, success_count, failure_count, avg_duration_ms)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [jobName, now, 'running', state.runCount, state.successCount, state.failureCount, state.avgDurationMs]
  );

  console.log(`[JOBS] ${jobName} started at ${now}`);
}

/** Mark job as completed successfully */
export async function markJobCompleted(jobName: string, durationMs: number, nextRun?: string): Promise<void> {
  const state = jobStates.get(jobName);
  if (!state) return;

  const now = getIstNow();
  state.status = 'completed';
  state.successCount++;
  state.avgDurationMs = Math.round((state.avgDurationMs * (state.successCount - 1) + durationMs) / state.successCount);
  if (nextRun) state.nextRun = nextRun;
  else {
    const next = new Date(now.getTime() + 60 * 60 * 1000); // default 1 hour
    state.nextRun = formatIstDate(next);
  }
  jobStates.set(jobName, state);

  const db = getDB();
  await db.run(
    `UPDATE job_control SET last_run = ?, next_run = ?, status = ?, success_count = ?, avg_duration_ms = ?
     WHERE job_name = ?`,
    [state.lastRun, state.nextRun, 'completed', state.successCount, state.avgDurationMs, jobName]
  );

  console.log(`[JOBS] ${jobName} completed in ${durationMs}ms, next run: ${state.nextRun}`);
}

/** Mark job as failed */
export async function markJobFailed(jobName: string, error: string, durationMs: number): Promise<void> {
  const state = jobStates.get(jobName);
  if (!state) return;

  state.status = 'failed';
  state.failureCount++;
  state.lastError = error;
  state.avgDurationMs = Math.round((state.avgDurationMs * (state.runCount - 1) + durationMs) / state.runCount);
  jobStates.set(jobName, state);

  const db = getDB();
  await db.run(
    `UPDATE job_control SET status = ?, last_error = ?, failure_count = ?, avg_duration_ms = ?
     WHERE job_name = ?`,
    ['failed', error, state.failureCount, state.avgDurationMs, jobName]
  );

  console.error(`[JOBS] ${jobName} failed after ${durationMs}ms: ${error}`);
}

/** Get job state */
export function getJobState(jobName: string): JobControlState | undefined {
  return jobStates.get(jobName);
}

/** Get all job states */
export function getAllJobStates(): JobControlState[] {
  return Array.from(jobStates.values()).sort((a, b) => a.jobName.localeCompare(b.jobName));
}

/** Check if job should run (based on trading day and schedule) */
export function shouldJobRun(jobName: string, forceTradingDay = true): boolean {
  const state = jobStates.get(jobName);
  if (!state || state.status === 'disabled') return false;
  if (state.status === 'running') return false; // Prevent overlap

  // Check if it's a trading day (for market-hours jobs)
  if (forceTradingDay && !isTradingDay(getIstNow())) {
    return false;
  }

  // Check if enough time has passed since last run
  if (state.lastRun) {
    const lastRun = new Date(state.lastRun);
    const now = getIstNow();
    const hoursSinceLastRun = (now.getTime() - lastRun.getTime()) / (1000 * 60 * 60);

    // Default minimum interval: 1 hour for most jobs
    const minInterval = jobName.includes('alpha40') ? 24 : // daily
                        jobName.includes('fundamental') ? 168 : // weekly
                        1; // hourly

    if (hoursSinceLastRun < minInterval) return false;
  }

  return true;
}

/** Run a job with automatic freshness tracking */
export async function runTrackedJob<T>(
  jobName: string,
  fn: () => Promise<T>,
  endpointKey?: string
): Promise<T> {
  const startTime = Date.now();
  await markJobStarted(jobName);

  try {
    const result = await fn();
    const duration = Date.now() - startTime;
    await markJobCompleted(jobName, duration);

    // Mark associated endpoint as fresh
    if (endpointKey) {
      await markDataFresh(endpointKey);
    }

    return result;
  } catch (error: any) {
    const duration = Date.now() - startTime;
    await markJobFailed(jobName, error.message || String(error), duration);
    throw error;
  }
}

/** Get comprehensive freshness report for admin dashboard */
export async function getFreshnessReport(): Promise<{
  endpoints: EndpointFreshness[];
  jobs: JobControlState[];
  overallStatus: 'healthy' | 'degraded' | 'critical';
  summary: { fresh: number; stale: number; critical: number; unknown: number; failedJobs: number };
}> {
  const endpoints = await getAllFreshness();
  const jobs = getAllJobStates();

  const counts = endpoints.reduce((acc, e) => {
    acc[e.status]++;
    return acc;
  }, { fresh: 0, stale: 0, critical: 0, unknown: 0 });

  const failedJobs = jobs.filter(j => j.status === 'failed').length;

  let overallStatus: 'healthy' | 'degraded' | 'critical' = 'healthy';
  if (counts.critical > 0 || failedJobs > 0) overallStatus = 'critical';
  else if (counts.stale > 0) overallStatus = 'degraded';

  return { endpoints, jobs, overallStatus, summary: { ...counts, failedJobs } };
}

/** Middleware to add freshness headers to responses */
export function freshnessMiddleware(req: any, res: any, next: any) {
  const originalJson = res.json.bind(res);
  res.json = (data: any) => {
    if (data && typeof data === 'object') {
      data._freshness = {
        checkedAt: formatIstDate(getIstNow()),
        serverTime: getIstNow().toISOString()
      };
    }
    return originalJson(data);
  };
  next();
}