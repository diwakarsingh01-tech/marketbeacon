import React, { useState, useEffect } from 'react';
import { Outlet, useLocation, Link } from 'react-router-dom';
import { DocSidebar } from './DocSidebar';
import Breadcrumbs from '../ui/Breadcrumbs';
import { Menu, Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { SUPPORT_EMAIL, TELEGRAM_URL } from '../../lib/constants';

interface DocLayoutProps {
  children?: React.ReactNode;
}

export const DocLayout: React.FC<DocLayoutProps> = ({ children }) => {
  const location = useLocation();
  const { theme, toggleTheme } = useTheme();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [lastScrollY, setLastScrollY] = useState(0);
  const [headerVisible, setHeaderVisible] = useState(true);

  useEffect(() => {
    if (window.innerWidth < 1024) {
      setIsSidebarOpen(false);
    }
  }, [location.pathname]);

  useEffect(() => {
    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > lastScrollY && currentScrollY > 100) {
        setHeaderVisible(false);
      } else {
        setHeaderVisible(true);
      }
      setLastScrollY(currentScrollY);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [lastScrollY]);

  const getBreadcrumbs = () => {
    const pathParts = location.pathname.split('/').filter(Boolean);
    if (pathParts[0] !== 'docs') return [];

    const crumbs = [{ label: 'Docs', href: '/docs/intro' }];

    let currentPath = '/docs';
    pathParts.slice(1).forEach(part => {
      currentPath += `/${part}`;
      crumbs.push({
        label: part
          .split('-')
          .map(w => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' '),
        href: currentPath,
      });
    });

    return crumbs;
  };

  const breadcrumbs = getBreadcrumbs();

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <DocSidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0 lg:ml-0">
        {/* Top Header - Mobile only */}
        <header
          className={`
            fixed top-0 left-0 right-0 z-[100] lg:hidden
            bg-[var(--background)]/95 backdrop-blur-xl border-b border-[var(--border)]
            transition-transform duration-300 ease-in-out
            ${headerVisible ? 'translate-y-0' : '-translate-y-full'}
          `}
          role="banner"
        >
          <div className="flex items-center justify-between h-16 px-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="min-w-11 min-h-11 inline-flex items-center justify-center -ml-2 rounded-xl text-[var(--muted-foreground)] hover:text-[var(--foreground)] hover:bg-[var(--secondary)] transition-colors"
                aria-label="Open navigation"
              >
                <Menu className="h-5 w-5" />
              </button>
              <Link to="/docs/intro" className="font-black text-lg text-[var(--foreground)]">
                MarketBeacon Docs
              </Link>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleTheme}
                aria-pressed={theme === 'dark'}
                aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]"
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <Link
                to="/app"
                className="min-h-11 inline-flex items-center px-3.5 text-xs font-bold text-[var(--primary-foreground)] bg-[var(--primary)] rounded-xl hover:bg-[var(--primary-hover)] transition-colors"
              >
                Launch App
              </Link>
            </div>
          </div>
        </header>

        {/* Desktop Header */}
        <header
          className={`
            hidden lg:sticky lg:top-0 z-[90]
            bg-[var(--background)]/90 backdrop-blur-xl border-b border-[var(--border)]
            transition-transform duration-300 ease-in-out
            ${headerVisible ? 'translate-y-0' : '-translate-y-full'}
          `}
          role="banner"
        >
          <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between gap-4">
            <div>{breadcrumbs.length > 0 && <Breadcrumbs items={breadcrumbs} />}</div>
            <button
              type="button"
              onClick={toggleTheme}
              aria-pressed={theme === 'dark'}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="min-w-11 min-h-11 inline-flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)] text-[var(--foreground)]"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 pt-16 lg:pt-8 pb-20" id="main-content" tabIndex={-1}>
          <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 py-8 md:py-12">
            {children || <Outlet />}
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t border-[var(--border)] bg-[var(--card)] shrink-0">
          <div className="max-w-7xl mx-auto px-4 md:px-6 lg:px-8 py-8 md:py-12">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
              <div>
                <h2 className="text-sm font-black text-[var(--foreground)] mb-4">Documentation</h2>
                <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
                  <li>
                    <Link to="/docs/intro" className="hover:text-[var(--primary)] transition-colors">
                      Introduction
                    </Link>
                  </li>
                  <li>
                    <Link to="/docs/quickstart" className="hover:text-[var(--primary)] transition-colors">
                      Quick Start
                    </Link>
                  </li>
                  <li>
                    <Link to="/docs/abc-framework" className="hover:text-[var(--primary)] transition-colors">
                      ABCD Framework
                    </Link>
                  </li>
                  <li>
                    <Link to="/docs/strategies" className="hover:text-[var(--primary)] transition-colors">
                      All Strategies
                    </Link>
                  </li>
                  <li>
                    <Link to="/docs/api-reference" className="hover:text-[var(--primary)] transition-colors">
                      API Reference
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <h2 className="text-sm font-black text-[var(--foreground)] mb-4">Platform</h2>
                <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
                  <li>
                    <Link to="/analysis/" className="hover:text-[var(--primary)] transition-colors">
                      Stock Directory
                    </Link>
                  </li>
                  <li>
                    <Link to="/model-portfolio" className="hover:text-[var(--primary)] transition-colors">
                      Model Portfolio
                    </Link>
                  </li>
                  <li>
                    <Link to="/license-desk" className="hover:text-[var(--primary)] transition-colors">
                      Pricing &amp; Plans
                    </Link>
                  </li>
                  <li>
                    <Link to="/blog/" className="hover:text-[var(--primary)] transition-colors">
                      Research Blog
                    </Link>
                  </li>
                  <li>
                    <Link to="/guide" className="hover:text-[var(--primary)] transition-colors">
                      Website Tour
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <h2 className="text-sm font-black text-[var(--foreground)] mb-4">Reference</h2>
                <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
                  <li>
                    <Link to="/methodology" className="hover:text-[var(--primary)] transition-colors">
                      Methodology
                    </Link>
                  </li>
                  <li>
                    <Link to="/about" className="hover:text-[var(--primary)] transition-colors">
                      About &amp; Authors
                    </Link>
                  </li>
                  <li>
                    <Link to="/docs/glossary" className="hover:text-[var(--primary)] transition-colors">
                      Glossary
                    </Link>
                  </li>
                  <li>
                    <Link to="/docs/faq" className="hover:text-[var(--primary)] transition-colors">
                      FAQ
                    </Link>
                  </li>
                </ul>
              </div>
              <div>
                <h2 className="text-sm font-black text-[var(--foreground)] mb-4">Support</h2>
                <ul className="space-y-2 text-sm text-[var(--muted-foreground)]">
                  <li>
                    <a
                      href={TELEGRAM_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[var(--primary)] transition-colors"
                    >
                      Telegram
                    </a>
                  </li>
                  <li>
                    <Link to="/connect" className="hover:text-[var(--primary)] transition-colors">
                      System Status
                    </Link>
                  </li>
                  <li>
                    <Link to="/contact" className="hover:text-[var(--primary)] transition-colors">
                      Contact Form
                    </Link>
                  </li>
                  <li>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="hover:text-[var(--primary)] transition-colors"
                    >
                      {SUPPORT_EMAIL}
                    </a>
                  </li>
                </ul>
              </div>
            </div>
            <div className="mt-8 pt-8 border-t border-[var(--border)] flex flex-col md:flex-row items-center justify-between gap-4">
              <p className="text-xs text-[var(--muted-foreground)]">
                © 2026 MarketBeacon Technologies · Educational research only, not SEBI investment advice.
              </p>
              <div className="flex items-center gap-6 text-xs text-[var(--muted-foreground)]">
                <Link to="/privacy-policy" className="hover:text-[var(--primary)] transition-colors">
                  Privacy Policy
                </Link>
                <Link to="/terms" className="hover:text-[var(--primary)] transition-colors">
                  Terms of Service
                </Link>
                <Link to="/disclaimer" className="hover:text-[var(--primary)] transition-colors">
                  Disclaimer
                </Link>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
};
