import React from 'react';
import { Link } from 'react-router-dom';
import { Scale } from 'lucide-react';
import SEO from '../components/SEO';
import {
  COMPANY_LEGAL_NAME,
  GRIEVANCE_OFFICER,
  PAYMENT_PROCESSOR,
  REFUND_WINDOW_HOURS,
  SUPPORT_EMAIL,
  TRIAL_CODE,
  WHATSAPP_DISPLAY,
} from '../lib/constants';

const TermsOfServicePage: React.FC = () => {
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const sections = [
    {
      title: '1. Acceptance of Terms',
      body: `By accessing or using MarketBeacon Pro ("the Platform"), operated by ${COMPANY_LEGAL_NAME}, you agree to be bound by these Terms of Service. If you do not agree, do not use the Platform.\n\nWe reserve the right to update these terms at any time. Continued use after changes constitutes acceptance.`,
    },
    {
      title: '2. Service Description',
      body: `MarketBeacon Pro provides quantitative research tools, rules-based fundamental audits, and ABCD Tranche reference levels based on publicly available market data. The Platform is strictly an educational and informational research tool.\n\nWe explicitly and categorically do NOT provide:\n• Personalized investment advice\n• Buy/sell recommendations or price targets\n• Portfolio management services\n• SEBI-registered advisory services`,
    },
    {
      title: '3. Eligibility',
      body: `You must be at least 18 years old to use the Platform.\n\nBy registering, you represent that:\n• You are of legal age\n• All information provided is accurate\n• You understand the risks of equity and derivatives markets`,
    },
    {
      title: '4. Account Registration & Security',
      body: `You are responsible for maintaining the confidentiality of your account credentials. Notify us immediately at ${SUPPORT_EMAIL} of any unauthorized use.\n\nWe reserve the right to suspend or terminate accounts that:\n• Violate these terms\n• Engage in abusive or fraudulent activity\n• Attempt to reverse-engineer or scrape the Platform without written permission`,
    },
    {
      title: '5. Subscriptions, Payments & 48-Hour Refund Policy',
      body: `Paid plans are billed monthly or annually in INR via ${PAYMENT_PROCESSOR} (UPI, cards, netbanking) or manual UPI + 12-digit UTR verification. We do not store card details.\n\nLicense tiers:\n• Free (₹0): 100-Point Audit Scores, Bollinger & Envelope basics, Portfolio Tracker & Trade Journal\n• Pro (₹99/month or ₹799/year): Everything in Free, plus ABCD Reference Ladder, 52-Week Scanner, SMA + BCD, and Cup with Handle\n• Alpha (₹199/month or ₹1,599/year): Everything in Pro, plus 67% Institutional Reset, Velocity 20%, and full FII/DII Alpha Hub baskets\n\n7-Day Trial & ${REFUND_WINDOW_HOURS}-Hour Refund Assurance:\n• Eligible accounts can test paid workspaces using trial code ${TRIAL_CODE}.\n• Trial-to-paid upgrades and first-time subscriptions qualify for a full refund within ${REFUND_WINDOW_HOURS} hours of charge by emailing ${SUPPORT_EMAIL} with your payment ID or UTR.\n• You may cancel future renewals at any time before the next billing cycle.`,
    },
    {
      title: '6. Intellectual Property',
      body: `All content, rules-based scoring models, ABCD Tranche logic, and platform code are the property of ${COMPANY_LEGAL_NAME}.\n\nYou may not copy, redistribute, train competing models on, or resell access to the Platform without written permission.`,
    },
    {
      title: '7. Prohibited Conduct',
      body: `You agree NOT to:\n• Use the Platform for illegal purposes\n• Attempt to disrupt or overload our servers\n• Scrape or bulk-extract data beyond normal usage\n• Impersonate others or share single-user accounts across multiple individuals`,
    },
    {
      title: '8. Disclaimer of Warranties',
      body: `THE PLATFORM IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED.\n\nMarket data and corporate filings may be delayed or contain source discrepancies. All financial decisions are your sole responsibility.`,
    },
    {
      title: '9. Limitation of Liability',
      body: `TO THE MAXIMUM EXTENT PERMITTED BY LAW, ${COMPANY_LEGAL_NAME} SHALL NOT BE LIABLE FOR ANY INVESTMENT LOSSES, TRADING LOSSES, OR INDIRECT DAMAGES. Our aggregate liability shall not exceed the amount paid by you in the 12 months preceding the claim.`,
    },
    {
      title: '10. Indemnification',
      body: `You agree to indemnify and hold ${COMPANY_LEGAL_NAME} harmless from claims, damages, or expenses arising from your use of the Platform or violation of these terms.`,
    },
    {
      title: '11. Termination',
      body: `We may suspend or terminate access for material violations of these terms. Upon termination, your license to use paid features ends immediately, and Sections 6, 8, 9, 10, and 12 survive termination.`,
    },
    {
      title: '12. Governing Law & Jurisdiction',
      body: `These terms are governed by the laws of India. Any disputes shall be subject to the exclusive jurisdiction of the competent courts in India.`,
    },
    {
      title: '13. Contact Information',
      body: `For billing, refund, or legal inquiries:\n\nEmail: ${SUPPORT_EMAIL}\nWhatsApp: ${WHATSAPP_DISPLAY}\nAddress: ${GRIEVANCE_OFFICER.address}`,
    },
  ];

  return (
    <div className="bg-[var(--background)] text-[var(--foreground)] py-12 sm:py-16 px-4 sm:px-6">
      <SEO
        title="Terms of Service"
        description="MarketBeacon Pro Terms of Service, Free/Pro/Alpha plans, Razorpay & UPI billing, and 48-hour refund policy."
        url="/terms"
      />

      <div className="max-w-3xl mx-auto space-y-10">
        <header className="space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[var(--border)] bg-[var(--secondary)]">
            <Scale className="h-4 w-4 text-[var(--primary)]" />
            <span className="text-xs font-bold text-[var(--primary)] uppercase tracking-widest">
              Legal Agreement
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--foreground)]">
            Terms of Service
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Effective Date: 2026-06-06 · {COMPANY_LEGAL_NAME}
          </p>
          <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed max-w-2xl">
            By using MarketBeacon Pro, you agree to these terms covering Free, Pro, and Alpha software plans, our 48-hour refund assurance, and educational-use boundaries.
          </p>
        </header>

        <div className="space-y-6">
          {sections.map((section, idx) => (
            <section
              key={idx}
              className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 sm:p-8"
            >
              <h2 className="text-lg font-black text-[var(--foreground)] mb-4 tracking-tight">
                {section.title}
              </h2>
              <div className="space-y-2">
                {section.body.split('\n').map((line, j) => (
                  <p
                    key={j}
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

        <aside className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-6 sm:p-8 space-y-2">
          <h2 className="text-xs font-black text-[var(--primary)] uppercase tracking-widest">
            Billing &amp; Support Questions
          </h2>
          <p className="text-sm text-[var(--muted-foreground)] leading-relaxed">
            Email{' '}
            <a href={`mailto:${SUPPORT_EMAIL}`} className="underline text-[var(--foreground)] font-semibold">
              {SUPPORT_EMAIL}
            </a>{' '}
            · WhatsApp {WHATSAPP_DISPLAY} ·{' '}
            <Link to="/license-desk" className="underline text-[var(--primary)] font-semibold">
              Compare Plans
            </Link>
          </p>
        </aside>
      </div>
    </div>
  );
};

export default TermsOfServicePage;
