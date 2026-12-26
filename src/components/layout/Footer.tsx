import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import BrandLogo from '../brand/BrandLogo';
import { useTheme } from '../../context/ThemeContext';
import {
  SUPPORT_EMAIL,
  TELEGRAM_URL,
  WHATSAPP_BASE,
  WHATSAPP_DISPLAY,
} from '../../lib/constants';

const Footer: React.FC = () => {
  const { theme } = useTheme();

  return (
    <footer className="mt-auto border-t border-[var(--border)] bg-[var(--card)] text-[var(--foreground)] px-4 sm:px-6 py-12">
      <div className="max-w-6xl mx-auto">
        <div className="grid sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] gap-9">
          <div>
            <BrandLogo variant={theme === 'dark' ? 'dark' : 'auto'} size={28} />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--muted-foreground)]">
              Rules-based Indian stock research that explains fundamental checks, strategy conditions, and portfolio decisions.
            </p>
            <div className="mt-4 inline-flex items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 text-xs leading-relaxed text-[var(--foreground)]">
              <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--primary)] mt-0.5" />
              <span>Educational research only. MarketBeacon is not a SEBI-registered investment adviser.</span>
            </div>
          </div>

          <FooterGroup
            title="Research"
            links={[
              { label: 'Stock Directory', to: '/analysis/' },
              { label: 'Stock Checker', to: '/check' },
              { label: 'Model Portfolio', to: '/model-portfolio' },
              { label: 'Methodology', to: '/methodology' },
              { label: 'Put Premium', to: '/put-premium', externalStatic: true },
            ]}
          />

          <FooterGroup
            title="Company"
            links={[
              { label: 'About', to: '/about' },
              { label: 'Pricing & Plans', to: '/license-desk' },
              { label: 'Blog', to: '/blog/' },
              { label: 'Quick Guide', to: '/guide' },
              { label: 'System Status', to: '/connect' },
            ]}
          />

          <div>
            <h2 className="text-sm font-black text-[var(--foreground)]">Support &amp; Legal</h2>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--muted-foreground)]">
              <li>
                <a
                  href={`mailto:${SUPPORT_EMAIL}`}
                  className="inline-flex items-center py-0.5 hover:text-[var(--primary)] transition-colors"
                >
                  {SUPPORT_EMAIL}
                </a>
              </li>
              <li>
                <a
                  href={WHATSAPP_BASE}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-0.5 hover:text-[var(--primary)] transition-colors"
                >
                  WhatsApp ({WHATSAPP_DISPLAY}) <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </li>
              <li>
                <a
                  href={TELEGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 py-0.5 hover:text-[var(--primary)] transition-colors"
                >
                  Telegram <ArrowUpRight className="w-3.5 h-3.5" />
                </a>
              </li>
              <li>
                <Link to="/contact" className="inline-flex items-center py-0.5 hover:text-[var(--primary)] transition-colors">
                  Contact Us
                </Link>
              </li>
              <li>
                <Link to="/privacy-policy#grievance" className="inline-flex items-center py-0.5 hover:text-[var(--primary)] transition-colors">
                  Privacy &amp; Grievance Officer
                </Link>
              </li>
              <li>
                <Link to="/terms" className="inline-flex items-center py-0.5 hover:text-[var(--primary)] transition-colors">
                  Terms &amp; Refunds
                </Link>
              </li>
              <li>
                <Link to="/disclaimer" className="inline-flex items-center py-0.5 hover:text-[var(--primary)] transition-colors">
                  Risk Disclosure
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-[var(--border)] flex flex-col sm:flex-row gap-2 justify-between text-xs text-[var(--muted-foreground)]">
          <span>© 2026 MarketBeacon Technologies · MarketBeacon Pro</span>
          <span>Prices and model outputs may be delayed. Verify information before making financial decisions.</span>
        </div>
      </div>
    </footer>
  );
};

interface FooterLinkItem {
  label: string;
  to: string;
  externalStatic?: boolean;
}

const FooterGroup = ({ title, links }: { title: string; links: FooterLinkItem[] }) => (
  <div>
    <h2 className="text-sm font-black text-[var(--foreground)]">{title}</h2>
    <ul className="mt-4 space-y-2.5 text-sm text-[var(--muted-foreground)]">
      {links.map(link => (
        <li key={link.to}>
          {link.externalStatic ? (
            <a
              href={link.to}
              className="inline-flex items-center py-0.5 hover:text-[var(--primary)] transition-colors"
            >
              {link.label}
            </a>
          ) : (
            <Link
              to={link.to}
              className="inline-flex items-center py-0.5 hover:text-[var(--primary)] transition-colors"
            >
              {link.label}
            </Link>
          )}
        </li>
      ))}
    </ul>
  </div>
);

export default Footer;
export { Footer };
