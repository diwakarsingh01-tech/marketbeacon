import { describe, it, expect, vi, beforeEach } from 'vitest';
import { withRetry, withCircuitBreaker, withResilience, CircuitBreaker, CircuitState, createResilientFetcher } from '../utils/retry.js';

describe('Retry Utility', () => {
  describe('withRetry', () => {
    it('Returns result on first successful call', async () => {
      const fn = vi.fn().mockResolvedValue('success');
      const result = await withRetry(fn);
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(1);
    });

    it('Retries on failure and succeeds', async () => {
      const fn = vi.fn()
        .mockRejectedValueOnce(new Error('ECONNREFUSED'))
        .mockResolvedValueOnce('success');
      const result = await withRetry(fn, { maxAttempts: 3 });
      expect(result).toBe('success');
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('Throws after all attempts exhausted', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));
      await expect(withRetry(fn, { maxAttempts: 2 })).rejects.toThrow();
      expect(fn).toHaveBeenCalledTimes(2);
    });

    it('Returns value on single attempt', async () => {
      const fn = vi.fn().mockResolvedValue(42);
      const result = await withRetry(fn);
      expect(result).toBe(42);
    });

    it('Does not retry non-retryable errors', async () => {
      const fn = vi.fn().mockRejectedValue(new Error('INVALID_INPUT'));
      await expect(withRetry(fn, { maxAttempts: 3 })).rejects.toThrow('INVALID_INPUT');
      expect(fn).toHaveBeenCalledTimes(1);
    });
  });

  describe('CircuitBreaker', () => {
    it('Returns CLOSED state initially', () => {
      const breaker = new CircuitBreaker({ failureThreshold: 3, timeout: 1000 });
      expect(breaker.getState()).toBe(CircuitState.CLOSED);
    });

    it('Transitions to OPEN after failures', () => {
      const breaker = new CircuitBreaker({ failureThreshold: 2, timeout: 1000 });
      breaker.recordFailure();
      breaker.recordFailure();
      expect(breaker.getState()).toBe(CircuitState.OPEN);
    });

    it('Records success', () => {
      const breaker = new CircuitBreaker({ failureThreshold: 5, timeout: 1000 });
      breaker.recordSuccess();
      expect(breaker.getState()).toBe(CircuitState.CLOSED);
    });

    it('Resets correctly', () => {
      const breaker = new CircuitBreaker({ failureThreshold: 2, timeout: 1000 });
      breaker.recordFailure();
      breaker.recordFailure();
      breaker.reset();
      expect(breaker.getState()).toBe(CircuitState.CLOSED);
    });
  });

  describe('withCircuitBreaker', () => {
    it('Allows call when CLOSED', async () => {
      const breaker = new CircuitBreaker({ failureThreshold: 5, timeout: 1000 });
      const result = await withCircuitBreaker(() => Promise.resolve('ok'), breaker);
      expect(result).toBe('ok');
    });

    it('Throws when OPEN and no fallback', async () => {
      const breaker = new CircuitBreaker({ failureThreshold: 1, timeout: 1000 });
      breaker.recordFailure();
      await expect(withCircuitBreaker(() => Promise.resolve('ok'), breaker)).rejects.toThrow('Circuit breaker OPEN');
    });

    it('Executes fallback when OPEN', async () => {
      const breaker = new CircuitBreaker({ failureThreshold: 1, timeout: 1000 });
      breaker.recordFailure();
      const result = await withCircuitBreaker(() => Promise.resolve('ok'), breaker, () => Promise.resolve('fallback'));
      expect(result).toBe('fallback');
    });
  });

  describe('withResilience', () => {
    it('Wraps a function with retry + circuit breaker', async () => {
      const fn = vi.fn().mockResolvedValue('resilient');
      const result = await withResilience(fn);
      expect(result).toBe('resilient');
    });
  });

  describe('createResilientFetcher', () => {
    it('Returns a fetcher function', () => {
      const fetcher = createResilientFetcher();
      expect(typeof fetcher).toBe('function');
    });
  });
});