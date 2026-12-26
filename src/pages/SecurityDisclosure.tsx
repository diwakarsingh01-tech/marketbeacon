import React from 'react';
import { ShieldAlert } from 'lucide-react';
import SEO from '../components/SEO';
import { COMPANY_LEGAL_NAME, SUPPORT_EMAIL } from '../lib/constants';

const SecurityDisclosurePage: React.FC = () => {
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const sections = [
    {
      title: '1. How to report a vulnerability',
      body: `If you believe you have found a security issue in MarketBeacon Pro, please report it privately rather than opening a public issue.\n\nEmail: ${SUPPORT_EMAIL} with the subject "Security vulnerability". Include: what the issue is, the URL or component affected, steps to reproduce, the potential impact, and any proof-of-concept you are comfortable sharing. You can also use the /contact form.`,
    },
    {
      title: '2. What to expect',
      body: `• Acknowledgement within 2 business days.\n• Triage and an initial assessment within 5 business days.\n• A fix or mitigation plan, and a timeline, for confirmed issues.\n• Notification when the issue is resolved.`,
    },
    {
      title: '3. Scope',
      body: `In scope: the marketbeaconpro.com website, its API and the authenticated app.\n\nOut of scope: denial-of-service attacks, social engineering, physical access, and issues in third-party services we do not control. Please do not test on live customer data or disrupt service.`,
    },
    {
      title: '4. Safe harbour',
      body: `We will not pursue legal action against researchers who act in good faith, follow this policy, and avoid data theft or service disruption. Please give us time to fix an issue before public disclosure.`,
    },
    {
      title: '5. Disclosure and credit',
      body: `We will publish a brief note after a fix, and will credit you if you want (optional).`,
    },
    {
      title: '6. Contact',
      body: `For security questions: ${SUPPORT_EMAIL}\n\n${COMPANY_LEGAL_NAME}`,
    },
  ];

  return (
    <div className="bg-[var(--background)] text-[var(--foreground)] py-12 sm:py-16 px-4 sm:px-6">
      <SEO
        title="Vulnerability Disclosure — MarketBeacon Pro"
        description="How to report a security vulnerability in MarketBeacon Pro: reporting channel, what to include, response times, scope and safe harbour."
        url="/security/disclosure"
      />

      <div className="max-w-3xl mx-auto space-y-10">
        <header className="space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[var(--border)] bg-[var(--secondary)]">
            <ShieldAlert className="h-4 w-4 text-[var(--primary)]" />
            <span className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-widest">
              Security · Disclosure
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--foreground)]">
            Vulnerability Disclosure
          </h1>
          <p className="text-sm text-[var(--muted-foreground)]">
            Effective Date: 2026-12-26 · {COMPANY_LEGAL_NAME}
          </p>
          <p className="text-sm sm:text-base text-[var(--muted-foreground)] leading-relaxed max-w-2xl">
            How to report a security issue safely, what to include, and what to expect.
          </p>
        </header>

        <div
          role="note"
          className="rounded-2xl border border-[var(--border)] bg-[var(--secondary)] p-6 text-center"
        >
          <p className="text-sm font-bold text-[var(--foreground)]">
            Please report vulnerabilities privately to {SUPPORT_EMAIL} before public disclosure. This page covers security reporting, not investment guidance.
          </p>
        </div>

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
      </div>
    </div>
  );
};

export default SecurityDisclosurePage;