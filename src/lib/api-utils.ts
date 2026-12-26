/**
 * MarketBeacon Data Utilities
 * API URL resolution and safe JSON response parsing.
 */

export async function safeJsonParse(response: Response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    const isHtml = text.trim().toLowerCase().startsWith('<!doctype') || text.includes('<html');
    return {
      error: isHtml
        ? 'The service is temporarily unavailable. Please try again.'
        : 'We could not load this information. Please try again.',
      isHtmlResponse: isHtml,
      status: response.status,
      url: response.url,
    };
  }
}

export const getApiUrl = () => {
  try {
    const h = window.location.hostname;
    const p = window.location.protocol;

    // Production traffic must never follow a browser-stored API override.
    if (h === 'marketbeaconpro.com' || h === 'www.marketbeaconpro.com' || h === 'marketbeacon.vercel.app') {
      return window.location.origin;
    }

    const override = localStorage.getItem('mb_api_override');
    if (override && override.length > 5) {
      if (override.includes(':5173') || override.includes(':5174')) {
        localStorage.removeItem('mb_api_override');
      } else {
        return override;
      }
    }

    if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;

    const isLocal =
      h === 'localhost' ||
      h === '127.0.0.1' ||
      h.startsWith('192.') ||
      h.startsWith('10.') ||
      h.startsWith('172.') ||
      h.endsWith('.local');
    if (isLocal) return `${p}//${h}:3001`;

    return 'https://marketbeaconpro.com';
  } catch {
    return 'https://marketbeaconpro.com';
  }
};
