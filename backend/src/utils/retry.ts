/**
 * Automatic Failure Recovery with Retry/Backoff
 * Provides exponential backoff, circuit breaker, and retry logic for external API calls
 */

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  backoffMultiplier?: number;
  jitter?: boolean;
  retryableErrors?: string[];
  onRetry?: (attempt: number, error: Error) => void;
}

export interface CircuitBreakerOptions {
  failureThreshold?: number;
  successThreshold?: number;
  timeout?: number;
  onStateChange?: (state: CircuitState) => void;
}

export enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN'
}

export class CircuitBreaker {
  private state: CircuitState = CircuitState.CLOSED;
  private failures = 0;
  private successes = 0;
  private lastFailureTime = 0;
  private readonly failureThreshold: number;
  private readonly successThreshold: number;
  private readonly timeout: number;
  private readonly onStateChange?: (state: CircuitState) => void;

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = options.failureThreshold ?? 5;
    this.successThreshold = options.successThreshold ?? 2;
    this.timeout = options.timeout ?? 60000; // 1 minute
    this.onStateChange = options.onStateChange;
  }

  getState(): CircuitState {
    if (this.state === CircuitState.OPEN) {
      if (Date.now() - this.lastFailureTime >= this.timeout) {
        this.setState(CircuitState.HALF_OPEN);
      }
    }
    return this.state;
  }

  private setState(state: CircuitState): void {
    this.state = state;
    this.onStateChange?.(state);
  }

  recordSuccess(): void {
    this.failures = 0;
    if (this.state === CircuitState.HALF_OPEN) {
      this.successes++;
      if (this.successes >= this.successThreshold) {
        this.setState(CircuitState.CLOSED);
        this.successes = 0;
      }
    }
  }

  recordFailure(): void {
    this.failures++;
    this.lastFailureTime = Date.now();
    this.successes = 0;
    if (this.state === CircuitState.HALF_OPEN || this.failures >= this.failureThreshold) {
      this.setState(CircuitState.OPEN);
    }
  }

  reset(): void {
    this.state = CircuitState.CLOSED;
    this.failures = 0;
    this.successes = 0;
    this.lastFailureTime = 0;
  }
}

/**
 * Execute a function with automatic retry and exponential backoff
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const {
    maxAttempts = 3,
    baseDelayMs = 1000,
    maxDelayMs = 30000,
    backoffMultiplier = 2,
    jitter = true,
    retryableErrors = ['ECONNREFUSED', 'ETIMEDOUT', 'ENOTFOUND', 'ENETUNREACH', 'EAI_AGAIN', '408', '429', '500', '502', '503', '504'],
    onRetry
  } = options;

  let lastError: Error;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const result = await fn();
      return result;
    } catch (error: any) {
      lastError = error;

      if (attempt === maxAttempts) {
        throw error;
      }

      // Check if error is retryable
      const errorCode = error.code || error.response?.status?.toString() || error.message;
      const isRetryable = retryableErrors.some(e => errorCode.includes(e));

      if (!isRetryable) {
        throw error;
      }

      // Calculate delay with exponential backoff
      let delay = Math.min(baseDelayMs * Math.pow(backoffMultiplier, attempt - 1), maxDelayMs);

      // Add jitter (±25%)
      if (jitter) {
        const jitterAmount = delay * 0.25;
        delay = delay + (Math.random() * 2 - 1) * jitterAmount;
      }

      delay = Math.max(0, Math.round(delay));

      console.log(`[RETRY] Attempt ${attempt}/${maxAttempts} failed: ${error.message}. Retrying in ${delay}ms...`);
      onRetry?.(attempt, error);

      await sleep(delay);
    }
  }

  throw lastError!;
}

/**
 * Execute with circuit breaker protection
 */
export async function withCircuitBreaker<T>(
  fn: () => Promise<T>,
  breaker: CircuitBreaker,
  fallback?: () => Promise<T>
): Promise<T> {
  const state = breaker.getState();

  if (state === CircuitState.OPEN) {
    if (fallback) {
      console.log(`[CIRCUIT] Circuit OPEN, executing fallback`);
      return fallback();
    }
    throw new Error('Circuit breaker OPEN - service unavailable');
  }

  try {
    const result = await fn();
    breaker.recordSuccess();
    return result;
  } catch (error) {
    breaker.recordFailure();
    if (breaker.getState() === CircuitState.OPEN && fallback) {
      console.log(`[CIRCUIT] Circuit tripped, executing fallback`);
      return fallback();
    }
    throw error;
  }
}

/**
 * Combined retry + circuit breaker
 */
export async function withResilience<T>(
  fn: () => Promise<T>,
  retryOptions: RetryOptions = {},
  circuitBreaker?: CircuitBreaker
): Promise<T> {
  const breaker = circuitBreaker || new CircuitBreaker();

  return withRetry(
    () => withCircuitBreaker(fn, breaker),
    retryOptions
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Create a resilient fetcher for external APIs
 */
export function createResilientFetcher(baseOptions: RequestInit = {}) {
  const breaker = new CircuitBreaker({
    failureThreshold: 5,
    timeout: 60000,
    onStateChange: (state) => console.log(`[CIRCUIT] State changed to ${state}`)
  });

  return async function fetchWithResilience(url: string, options: RequestInit = {}): Promise<Response> {
    return withResilience(
      () => fetch(url, { ...baseOptions, ...options }),
      {
        maxAttempts: 3,
        baseDelayMs: 1000,
        maxDelayMs: 10000,
        backoffMultiplier: 2,
        jitter: true,
        onRetry: (attempt, error) => console.log(`[FETCH] Retry ${attempt} for ${url}: ${error.message}`)
      },
      breaker
    );
  };
}

// Singleton circuit breakers for common services
export const nseBreaker = new CircuitBreaker({ failureThreshold: 5, timeout: 60000 });
export const bseBreaker = new CircuitBreaker({ failureThreshold: 5, timeout: 60000 });
export const alphaVantageBreaker = new CircuitBreaker({ failureThreshold: 5, timeout: 60000 });
export const genericApiBreaker = new CircuitBreaker({ failureThreshold: 10, timeout: 120000 });

/**
 * Wrapper for NSE API calls with resilience
 */
export async function fetchNseWithResilience(url: string): Promise<any> {
  return withResilience(
    async () => {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json',
        }
      });
      if (!res.ok) throw new Error(`NSE API ${res.status}: ${res.statusText}`);
      return res.json();
    },
    { maxAttempts: 3, baseDelayMs: 1000, maxDelayMs: 10000 },
    nseBreaker
  );
}

/**
 * Wrapper for generic API calls with resilience
 */
export async function fetchApiWithResilience<T>(url: string, options: RequestInit = {}): Promise<T> {
  return withResilience(
    async () => {
      const res = await fetch(url, {
        headers: { 'Accept': 'application/json', ...options.headers },
        ...options
      });
      if (!res.ok) throw new Error(`API ${res.status}: ${res.statusText}`);
      return res.json();
    },
    { maxAttempts: 3, baseDelayMs: 1000, maxDelayMs: 10000 },
    genericApiBreaker
  );
}