(function () {
  var THEME_KEY = 'mb_theme';
  var SW_VERSION_KEY = 'mb_sw_version';
  var CONSENT_KEY = 'mb_analytics_consent';
  var SW_VERSION = '2026-11-30';

  // 1. Pre-hydration theme initialization (prevents Light/Dark flash)
  try {
    var storedTheme = window.localStorage.getItem(THEME_KEY);
    var prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var activeTheme =
      storedTheme === 'light' || storedTheme === 'dark'
        ? storedTheme
        : prefersDark
          ? 'dark'
          : 'light';
    document.documentElement.setAttribute('data-theme', activeTheme);
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute('content', activeTheme === 'dark' ? '#0b1120' : '#ffffff');
    }
  } catch {
    document.documentElement.setAttribute('data-theme', 'light');
  }

  // 2. Clear any stale API override in production
  try {
    var host = window.location.hostname;
    if (
      host === 'marketbeaconpro.com' ||
      host === 'www.marketbeaconpro.com' ||
      host === 'marketbeacon.vercel.app'
    ) {
      window.localStorage.removeItem('mb_api_override');
    }
  } catch {}

  // 3. Version-gated Service Worker registration & stale-cache cleanup
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      try {
        var previousVersion = window.localStorage.getItem(SW_VERSION_KEY);
        if (previousVersion && previousVersion !== SW_VERSION && 'caches' in window) {
          caches
            .keys()
            .then(function (keys) {
              return Promise.all(
                keys.map(function (key) {
                  return caches.delete(key);
                })
              );
            })
            .catch(function () {});
        }
        window.localStorage.setItem(SW_VERSION_KEY, SW_VERSION);
      } catch {}

      navigator.serviceWorker.register('/sw.js').catch(function () {});
    });
  }

  // 4. Consent-gated GA4 loader (reads build-injected meta[name="mb-ga-id"])
  function loadAnalyticsIfConsented() {
    try {
      if (window.__mbGaLoaded) return;
      if (window.localStorage.getItem(CONSENT_KEY) !== 'granted') return;
      var gaMeta = document.querySelector('meta[name="mb-ga-id"]');
      var gaId = gaMeta ? gaMeta.getAttribute('content') || '' : '';
      if (!gaId || gaId.indexOf('%VITE_') === 0 || !/^G-[A-Z0-9]+$/i.test(gaId)) return;

      window.__mbGaLoaded = true;
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
      window.gtag('js', new Date());
      var script = document.createElement('script');
      script.async = true;
      script.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(gaId);
      document.head.appendChild(script);
      window.gtag('config', gaId, { anonymize_ip: true });
    } catch {}
  }

  window.__mbGrantAnalyticsConsent = function () {
    try {
      window.localStorage.setItem(CONSENT_KEY, 'granted');
    } catch {}
    loadAnalyticsIfConsented();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAnalyticsIfConsented);
  } else {
    loadAnalyticsIfConsented();
  }
})();
