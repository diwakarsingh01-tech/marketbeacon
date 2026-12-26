import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, Search, Bell, User, LogOut, ArrowRight, Sun, Moon } from 'lucide-react';
import BrandLogo from '../brand/BrandLogo';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { BASKETS } from '../../data/stocks';
import { authFetch } from '../../lib/authFetch';
import { getApiUrl, safeJsonParse } from '../../lib/api-utils';
import { navigation, adminNavigation } from './navigation';
import type { Notification } from '../../types';

const stocks = Array.from(new Set(Object.values(BASKETS).flat())).sort();
type Panel = 'menu' | 'search' | 'notifications' | 'account' | null;

const DESKTOP_NAV_LINKS = [
  { to: '/analysis/', label: 'Stock Directory' },
  { to: '/model-portfolio', label: 'Model Portfolio' },
  { to: '/license-desk', label: 'Pricing' },
  { to: '/blog/', label: 'Blog' },
] as const;

export default function TopNav() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const [panel, setPanel] = useState<Panel>(null);
  const [query, setQuery] = useState('');
  const [matches, setMatches] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [notificationError, setNotificationError] = useState(false);
  const dialog = useRef<HTMLDivElement>(null);

  const sections = user?.role === 'admin' ? [...navigation, adminNavigation] : navigation;
  const page = sections.flatMap(section => section.items).find(item => item.path === location.pathname);
  const unread = notifications.filter(item => item.unread).length;

  useEffect(() => {
    setPanel(null);
    setQuery('');
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    const open = () => setPanel('menu');
    const shortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setPanel('search');
      }
    };
    window.addEventListener('mb-open-navigation', open);
    document.addEventListener('keydown', shortcut);
    return () => {
      window.removeEventListener('mb-open-navigation', open);
      document.removeEventListener('keydown', shortcut);
    };
  }, []);

  useEffect(() => {
    if (!panel) return;
    const previous = document.activeElement as HTMLElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const frame = requestAnimationFrame(() =>
      dialog.current?.querySelector<HTMLElement>(panel === 'search' ? 'input' : 'button')?.focus()
    );
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setPanel(null);
      if (event.key !== 'Tab') return;
      const elements = Array.from(
        dialog.current?.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),input') || []
      );
      const first = elements[0];
      const last = elements.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', keydown);
      previous?.focus();
    };
  }, [panel]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    let cancelled = false;
    authFetch('/api/notifications')
      .then(async response => {
        const data = await safeJsonParse(response);
        if (!response.ok || !Array.isArray(data)) throw new Error();
        if (!cancelled) {
          setNotifications(data);
          setNotificationError(false);
        }
      })
      .catch(() => {
        if (!cancelled) setNotificationError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user, panel]);

  useEffect(() => {
    const value = query.trim();
    setSelected(-1);
    if (!value) {
      setMatches([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    setSearching(true);
    setMatches([]);
    let cancelled = false;
    const timer = setTimeout(async () => {
      let found = stocks.filter(symbol => symbol.includes(value.toUpperCase())).slice(0, 8);
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        const response = await fetch(getApiUrl() + '/api/search/stock?q=' + encodeURIComponent(value), {
          signal: controller.signal,
        });
        const data = await safeJsonParse(response);
        if (response.ok && Array.isArray(data.results)) {
          found = data.results.slice(0, 8).map((item: { symbol: string }) => item.symbol);
        }
      } catch {
        // Fallback to local basket symbols
      } finally {
        clearTimeout(timeout);
      }
      if (!cancelled) {
        setMatches(found);
        setSearching(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  const openStock = (symbol: string) => {
    setPanel(null);
    const encoded = encodeURIComponent(symbol);
    navigate(user ? `/stock/${encoded}` : `/analysis/${encoded}/`);
  };

  const titles = {
    menu: 'Explore MarketBeacon',
    search: 'Search stocks',
    notifications: 'Notifications',
    account: 'Your account',
  };

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="customer-header">
        <div className="customer-header-inner">
          <button
            type="button"
            className="customer-icon"
            onClick={() => setPanel('menu')}
            aria-label="Open main menu"
            aria-expanded={panel === 'menu'}
          >
            <Menu size={22} />
          </button>

          <Link to={user ? '/app' : '/'} className="customer-brand" aria-label="MarketBeacon home">
            <BrandLogo variant={theme === 'dark' ? 'dark' : 'auto'} size={30} />
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-1 ml-2">
            {DESKTOP_NAV_LINKS.map(item => (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  `min-h-11 px-3 rounded-xl text-sm font-semibold inline-flex items-center whitespace-nowrap transition-colors ${
                    isActive
                      ? 'bg-[var(--secondary)] text-[var(--primary)] border-b-2 border-[var(--primary)]'
                      : 'text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)]'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <a
              href="/put-premium"
              className="min-h-11 px-3 rounded-xl text-sm font-semibold inline-flex items-center whitespace-nowrap text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors"
            >
              Put Premium
            </a>
          </nav>

          <button
            type="button"
            className="customer-search-trigger hidden md:flex lg:hidden xl:flex"
            onClick={() => setPanel('search')}
          >
            <Search size={18} />
            <span className="truncate">Search stocks</span>
            <kbd>⌘K</kbd>
          </button>

          <button
            type="button"
            className="customer-icon md:hidden lg:inline-flex xl:hidden"
            aria-label="Search stocks"
            onClick={() => setPanel('search')}
          >
            <Search size={20} />
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-pressed={theme === 'dark'}
            aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            title={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
            className="customer-icon border border-[var(--border)] bg-[var(--card)]"
          >
            {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>

          {user ? (
            <>
              <button
                type="button"
                className="customer-icon relative"
                onClick={() => setPanel('notifications')}
                aria-label={'Notifications' + (unread ? ', ' + unread + ' unread' : '')}
              >
                <Bell size={20} />
                {unread > 0 && <span className="customer-unread">{unread}</span>}
              </button>
              <button
                type="button"
                className="customer-avatar"
                onClick={() => setPanel('account')}
                aria-label="Open account menu"
              >
                {user.name?.[0]?.toUpperCase() || <User size={18} />}
              </button>
            </>
          ) : (
            <Link className="customer-signin" to="/login">
              Sign in
            </Link>
          )}
        </div>
        {page && (
          <div className="customer-location">
            <span>{sections.find(section => section.items.some(item => item.path === page.path))?.title}</span>
            <span>/</span>
            <strong>{page.label}</strong>
          </div>
        )}
      </header>

      {panel &&
        createPortal(
          <div
            className="customer-overlay"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setPanel(null);
            }}
          >
            <div
              ref={dialog}
              role="dialog"
              aria-modal="true"
              aria-labelledby="customer-dialog-title"
              className={'customer-dialog ' + (panel === 'menu' ? 'customer-drawer' : '')}
            >
              <div className="customer-dialog-heading">
                <div>
                  <h2 id="customer-dialog-title">{titles[panel]}</h2>
                  <p>
                    {panel === 'menu'
                      ? 'Research. Understand. Track.'
                      : panel === 'search'
                        ? 'Choose a company to open its research page.'
                        : panel === 'account'
                          ? user?.email
                          : 'Updates for your account'}
                  </p>
                </div>
                <button
                  type="button"
                  className="customer-icon"
                  aria-label="Close dialog"
                  onClick={() => setPanel(null)}
                >
                  <X size={22} />
                </button>
              </div>

              {panel === 'menu' && (
                <nav aria-label="All pages" className="customer-menu">
                  {sections.map(section => (
                    <section key={section.title}>
                      <h3>{section.title}</h3>
                      {section.items.map(item => (
                        <NavLink
                          end
                          to={item.path}
                          key={item.path}
                          onClick={() => setPanel(null)}
                          className={({ isActive }) => 'customer-menu-link' + (isActive ? ' is-active' : '')}
                        >
                          <item.icon size={20} />
                          <span>
                            <strong>{item.label}</strong>
                            <small>{item.description}</small>
                          </span>
                          <ArrowRight size={15} />
                        </NavLink>
                      ))}
                    </section>
                  ))}
                  {!user && (
                    <Link className="customer-signin w-full mt-2" onClick={() => setPanel(null)} to="/login">
                      Sign in to your workspace
                    </Link>
                  )}
                </nav>
              )}

              {panel === 'search' && (
                <div className="customer-search-panel">
                  <form
                    onSubmit={event => {
                      event.preventDefault();
                      const symbol = matches[selected >= 0 ? selected : 0];
                      if (symbol) openStock(symbol);
                    }}
                  >
                    <label htmlFor="global-stock-search" className="sr-only">
                      Stock symbol
                    </label>
                    <input
                      id="global-stock-search"
                      autoComplete="off"
                      role="combobox"
                      aria-controls="stock-results"
                      aria-expanded={!!matches.length}
                      aria-activedescendant={selected >= 0 ? 'stock-result-' + selected : undefined}
                      value={query}
                      placeholder="Try TCS, INFY or RELIANCE"
                      onChange={event => setQuery(event.target.value)}
                      onKeyDown={event => {
                        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                          event.preventDefault();
                          setSelected(index =>
                            matches.length
                              ? (index + (event.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length
                              : -1
                          );
                        }
                      }}
                    />
                  </form>
                  <div aria-live="polite" className="customer-search-status">
                    {searching
                      ? 'Searching…'
                      : query.trim() && !matches.length
                        ? 'No matching stocks. Try the NSE trading symbol.'
                        : query.trim()
                          ? matches.length + ' matching stocks'
                          : 'Popular stocks to explore'}
                  </div>
                  <div id="stock-results" role="listbox" aria-label="Stock matches">
                    {(query.trim() ? matches : ['TCS', 'INFY', 'RELIANCE', 'HDFCBANK']).map((symbol, index) => (
                      <button
                        type="button"
                        role="option"
                        aria-selected={selected === index}
                        id={'stock-result-' + index}
                        className={'customer-stock-result' + (selected === index ? ' is-active' : '')}
                        key={symbol}
                        onClick={() => openStock(symbol)}
                      >
                        <span>{symbol}</span>
                        <span>
                          Open research <ArrowRight size={16} />
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {panel === 'account' && (
                <div
                  className="customer-account"
                  onClick={event => {
                    if ((event.target as HTMLElement).closest('a')) setPanel(null);
                  }}
                >
                  <p>
                    Signed in as <strong>{user?.name}</strong>
                  </p>
                  <span className="customer-plan">{user?.tier} plan</span>
                  <Link to="/profile">
                    Profile &amp; security <User size={18} />
                  </Link>
                  <Link to="/license-desk">
                    Plans &amp; billing <ArrowRight size={18} />
                  </Link>
                  <Link to="/guide">
                    Take a website tour <ArrowRight size={18} />
                  </Link>
                  <button type="button" onClick={logout}>
                    Sign out <LogOut size={18} />
                  </button>
                </div>
              )}

              {panel === 'notifications' && (
                <div className="customer-notifications">
                  {notificationError ? (
                    <p role="alert">Notifications could not load. Close and reopen to retry.</p>
                  ) : !notifications.length ? (
                    <p>You’re all caught up. Account updates will appear here.</p>
                  ) : (
                    notifications.map(item => (
                      <button
                        type="button"
                        key={item.id}
                        className={item.unread ? 'is-unread' : ''}
                        onClick={async () => {
                          try {
                            const response = await authFetch('/api/notifications/' + item.id + '/read', {
                              method: 'PATCH',
                            });
                            if (!response.ok) throw new Error();
                            setNotifications(current =>
                              current.map(note => (note.id === item.id ? { ...note, unread: 0 } : note))
                            );
                          } catch {
                            setNotificationError(true);
                          }
                        }}
                      >
                        <strong>
                          {item.title || 'Account update'}
                          {item.unread ? ' · Unread' : ''}
                        </strong>
                        <span>{item.message}</span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
