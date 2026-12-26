import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import SEO from '../components/SEO';
import {
  COMPANY_LEGAL_NAME,
  GRIEVANCE_OFFICER,
  PAYMENT_PROCESSOR,
  SUPPORT_EMAIL,
  WHATSAPP_DISPLAY,
} from '../lib/constants';

const PrivacyPolicyPage: React.FC = () => {
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const sections = [
    {
      id: 'collect',
      title: '1. Information We Collect',
      body: `When you register for MarketBeacon Pro, we collect:\n\n• Email address and name (for account creation)\n• Usage data (pages visited, features used) only where analytics consent is enabled\n• Device information (browser type, OS) for performance and compatibility\n• Payment reference (Razorpay order/payment ID or 12-digit UPI UTR — we do NOT store card or bank credentials)\n\nWe do NOT collect Aadhaar, PAN, demat credentials, or bank account numbers.`,
    },
    {
      id: 'use',
      title: '2. How We Use Your Information',
      body: `Your information is used exclusively to:\n\n• Provide and operate the MarketBeacon Pro platform\n• Send transactional emails (account verification, license activation, refund confirmations)\n• Respond to support and DPDP data-rights requests\n• Maintain platform security and prevent abuse\n\nWe do NOT sell, rent, or share your personal information with third parties for marketing purposes.`,
    },
    {
      id: 'sebi',
      title: '3. SEBI Compliance Disclosure',
      body: `MarketBeacon Pro is a quantitative research and rules-based modeling platform. We are NOT a SEBI-registered Investment Adviser (IA) or Research Analyst (RA).\n\nAll audit scores, strategy signals, ABCD zones, and screener results are pre-coded mathematical models based on publicly available market data for educational and personal research purposes ONLY.`,
    },
    {
      id: 'security',
      title: '4. Data Storage & Security',
      body: `All user data is stored on hardened servers with TLS encryption in transit.\n\nWe implement industry-standard security practices including:\n• Encrypted password storage (bcrypt hashing)\n• Session authentication with expiry\n• Strict role-based access controls`,
    },
    {
      id: 'cookies',
      title: '5. Cookies & Consent-Gated Analytics',
      body: `We use essential browser storage for authentication, theme preference, and service reliability.\n\nGoogle Analytics 4 is consent-gated and only loads when you opt in. We do not use advertising pixels or third-party ad-network trackers.`,
    },
    {
      id: 'retention',
      title: '6. Data Retention',
      body: `Active account data is retained while your account remains active.\n\nUpon verified deletion request:\n• Personal account data is deleted within 30 days (subject to statutory billing record retention under Indian tax law)\n\nYou may request data deletion at any time by contacting ${SUPPORT_EMAIL}.`,
    },
    {
      id: 'third-party',
      title: '7. Third-Party Services & Payment Processing',
      body: `We use the following third-party service providers:\n• ${PAYMENT_PROCESSOR} — online UPI, card, and netbanking checkout processing (PCI-DSS compliant)\n• Google Identity Services — optional Google OAuth sign-in\n• Google Analytics 4 — consent-gated anonymous product analytics\n• Public exchange & corporate filing feeds — NSE/BSE market and financial data\n\nEach third-party provider governs its processing under its respective privacy policy.`,
    },
    {
      id: 'rights',
      title: '8. Your Rights Under India DPDP Act, 2023',
      body: `As a Data Principal, you have the right to:\n• Obtain a summary of personal data processed and processing activities\n• Request correction, completion, or updating of inaccurate personal data\n• Request erasure of your personal data\n• Withdraw consent for optional analytics or communications\n• Nominate an individual to exercise rights on your behalf\n\nTo exercise these rights, write to ${SUPPORT_EMAIL}.`,
    },
    {
      id: 'changes',
      title: '9. Changes to This Policy',
      body: `We may update this Privacy Policy periodically. Material changes will be notified via email to registered users or prominently on this page.\n\nLast updated: 2026-06-06`,
    },
    {
      id: 'grievance',
      title: '10. DPDP Grievance Officer & Contact Details',
      body: `For privacy queries, consent withdrawal, data deletion, or grievance redressal under the Digital Personal Data Protection Act, 2023:\n\nGrievance Officer: ${GRIEVANCE_OFFICER.name}\nDesignation: ${GRIEVANCE_OFFICER.designation}\nEmail: ${GRIEVANCE_OFFICER.email}\nWhatsApp: ${WHATSAPP_DISPLAY}\nPostal Address: ${GRIEVANCE_OFFICER.address}\nResponse SLA: ${GRIEVANCE_OFFICER.responseSla}`,
    },
  ];

  return (
    <div className="bg-[var(--background)] text-[var(--foreground)] py-12 sm:py-16 px-4 sm:px-6">
      <SEO
        title="Privacy Policy"
        description="MarketBeacon Pro privacy policy, Razorpay payment disclosure, and DPDP Act 2023 Grievance Officer contact."
        url="/privacy-policy"
      />

      <div className="max-w-3xl mx-auto space-y-10">
        <header className="space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[var(--border)] bg-[var(--secondary)]">
            <ShieldCheck className="h-4 w-4 text-[var(--primary)]" />
            <span className="text-xs font-bold text-[var(--primary)] uppercase tracking-widest">
              Educational Tool · DPDP Act 2023 Notice
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--foreground)]">
            Privacy Policy
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Effective Date: 2026-06-06 · {COMPANY_LEGAL_NAME}
          </p>
          <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed max-w-2xl">
            We believe in full transparency. This policy explains what data we collect, how payments and analytics work, and how to contact our DPDP Grievance Officer.
          </p>
        </header>

        <div className="space-y-6">
          {sections.map(section => (
            <section
              key={section.id}
              id={section.id}
              className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 scroll-mt-24"
            >
              <h2 className="text-lg font-black text-[var(--foreground)] mb-4 tracking-tight">
                {section.title}
              </h2>
              <div className="space-y-2">
                {section.body.split('\n').map((line, idx) => (
                  <p
                    key={idx}
                    className={`text-sm leading-relaxed ${
                      line.startsWith('•')
                        ? 'text-[var(--foreground)] pl-4'
                        : 'text-[var(--muted-foreground)]'
                    }`}
                  >
                    {line}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <aside className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-6 sm:p-8 space-y-3">
          <h2 className="text-xs font-black text-[var(--warning)] uppercase tracking-widest">
            Important Regulatory Disclaimer
          </h2>
          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            MarketBeacon Pro is an educational stock research platform. Nothing on this site constitutes SEBI-registered investment advice, buy/sell recommendations, or portfolio management.{' '}
            <Link to="/disclaimer" className="underline text-[var(--primary)] font-semibold">
              Read full disclaimer
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
};

export default PrivacyPolicyPage;
