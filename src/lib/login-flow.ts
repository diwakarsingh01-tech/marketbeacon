/** Only navigate to an internal, non-auth route after sign-in. */
export function safeLoginDestination(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || /[\\\s]/.test(value)) return '/app';
  try {
    const url = new URL(value, 'https://marketbeaconpro.com');
    if (url.origin !== 'https://marketbeaconpro.com' || /^\/(login|pin-login|auth)(\/|$)/.test(url.pathname)) return '/app';
    return url.pathname + url.search + url.hash;
  } catch { return '/app'; }
}

export function loginErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : '';
  if (error instanceof Error && ['AbortError', 'TimeoutError'].includes(error.name)) return 'The connection took too long. Please try again.';
  if (/load failed|failed to fetch|network|fetch failed/i.test(message)) return 'We could not connect. Check your internet connection and try again.';
  return message || 'Sign-in could not be completed. Please try again.';
}
