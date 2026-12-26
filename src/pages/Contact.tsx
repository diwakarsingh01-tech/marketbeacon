import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Mail, MessageSquare, Send, CheckCircle, Phone, ShieldCheck, Building2 } from 'lucide-react';
import SEO from '../components/SEO';
import { getApiUrl } from '../lib/api-utils';
import {
  COMPANY_LEGAL_NAME,
  GRIEVANCE_OFFICER,
  PAYMENT_PROCESSOR,
  SUPPORT_EMAIL,
  WHATSAPP_BASE,
  WHATSAPP_DISPLAY,
} from '../lib/constants';

const API_URL = getApiUrl();

const ContactPage: React.FC = () => {
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setError('Please fill in all required fields.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch(`${API_URL}/api/contact`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error('Failed to send');
      setSubmitted(true);
    } catch {
      setError(`Something went wrong. Please email us directly at ${SUPPORT_EMAIL}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="bg-[var(--background)] text-[var(--foreground)] py-20 px-4 sm:px-6 flex items-center justify-center">
        <SEO
          title="Contact Us"
          description="Get in touch with MarketBeacon Pro. Support, DPDP grievance contact, and product inquiries."
          url="/contact"
        />
        <div className="text-center max-w-md w-full rounded-3xl border border-[var(--border)] bg-[var(--card)] p-8 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-[var(--secondary)] border border-[var(--border)] flex items-center justify-center mx-auto mb-6">
            <CheckCircle className="w-8 h-8 text-[var(--success)]" />
          </div>
          <h1 className="text-2xl font-black text-[var(--foreground)] mb-3">Message Sent</h1>
          <p className="text-[var(--muted-foreground)] text-sm mb-8">
            Thank you for reaching out. We typically reply within 24 business hours.
          </p>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center justify-center px-6 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] rounded-xl font-bold text-sm transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[var(--background)] text-[var(--foreground)] py-12 sm:py-16 px-4 sm:px-6">
      <SEO
        title="Contact Us"
        description="Get in touch with MarketBeacon Pro. Support, DPDP grievance officer details, and product feedback."
        url="/contact"
      />

      <div className="max-w-4xl mx-auto space-y-10">
        <header className="text-center max-w-2xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-[var(--border)] bg-[var(--secondary)]">
            <MessageSquare className="h-4 w-4 text-[var(--primary)]" />
            <span className="text-xs font-bold text-[var(--primary)] uppercase tracking-widest">
              Support &amp; Compliance
            </span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight text-[var(--foreground)]">
            Contact Us
          </h1>
          <p className="text-[var(--muted-foreground)] text-sm sm:text-base leading-relaxed">
            Questions about your subscription, 48-hour trial-upgrade refunds, or DPDP data rights? Reach our team directly.
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
          {/* Contact & DPDP Grievance Details */}
          <div className="space-y-6">
            <section className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 space-y-4">
              <h2 className="text-base font-black text-[var(--foreground)]">Official Support Channels</h2>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-[var(--secondary)] border border-[var(--border)] rounded-xl shrink-0">
                    <Mail className="h-4 w-4 text-[var(--primary)]" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider">
                      Support Email
                    </p>
                    <a
                      href={`mailto:${SUPPORT_EMAIL}`}
                      className="text-sm font-semibold text-[var(--foreground)] hover:text-[var(--primary)] underline underline-offset-4 transition-colors"
                    >
                      {SUPPORT_EMAIL}
                    </a>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <div className="p-2.5 bg-[var(--secondary)] border border-[var(--border)] rounded-xl shrink-0">
                    <Phone className="h-4 w-4 text-[var(--primary)]" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[var(--muted-foreground)] uppercase tracking-wider">
                      Unified WhatsApp Support
                    </p>
                    <a
                      href={WHATSAPP_BASE}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-semibold text-[var(--foreground)] hover:text-[var(--primary)] underline underline-offset-4 transition-colors"
                    >
                      {WHATSAPP_DISPLAY}
                    </a>
                  </div>
                </div>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] leading-relaxed pt-2 border-t border-[var(--border)]">
                Response SLA: within <strong className="text-[var(--foreground)]">24 hours</strong> on business days.
              </p>
            </section>

            <section
              aria-labelledby="contact-grievance-heading"
              className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 space-y-3"
            >
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[var(--primary)] shrink-0" />
                <h2 id="contact-grievance-heading" className="text-base font-black text-[var(--foreground)]">
                  DPDP Grievance Officer
                </h2>
              </div>
              <div className="space-y-1.5 text-sm text-[var(--muted-foreground)]">
                <p>
                  <strong className="text-[var(--foreground)]">Officer:</strong> {GRIEVANCE_OFFICER.name}
                </p>
                <p>
                  <strong className="text-[var(--foreground)]">Designation:</strong> {GRIEVANCE_OFFICER.designation}
                </p>
                <p>
                  <strong className="text-[var(--foreground)]">Email:</strong>{' '}
                  <a href={`mailto:${GRIEVANCE_OFFICER.email}`} className="underline hover:text-[var(--primary)]">
                    {GRIEVANCE_OFFICER.email}
                  </a>
                </p>
                <p>
                  <strong className="text-[var(--foreground)]">Phone / WhatsApp:</strong> {GRIEVANCE_OFFICER.phone}
                </p>
              </div>
              <p className="text-xs text-[var(--muted-foreground)] leading-relaxed pt-2 border-t border-[var(--border)]">
                {GRIEVANCE_OFFICER.responseSla}
              </p>
            </section>

            <section className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 space-y-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[var(--primary)] shrink-0" />
                <h2 className="text-base font-black text-[var(--foreground)]">{COMPANY_LEGAL_NAME}</h2>
              </div>
              <p className="text-sm text-[var(--muted-foreground)]">{GRIEVANCE_OFFICER.address}</p>
              <p className="text-xs text-[var(--muted-foreground)]">
                Online payments processed via {PAYMENT_PROCESSOR} &amp; manual UPI + UTR verification.{' '}
                <Link to="/privacy-policy#grievance" className="underline hover:text-[var(--primary)]">
                  Read Privacy Policy
                </Link>
              </p>
            </section>
          </div>

          {/* Accessible Contact Form */}
          <section className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 sm:p-8">
            <h2 className="text-lg font-black text-[var(--foreground)] mb-6">Send a Message</h2>
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div>
                <label
                  htmlFor="contact-name"
                  className="block text-xs font-bold text-[var(--foreground)] uppercase tracking-wider mb-2"
                >
                  Full Name *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  name="name"
                  autoComplete="name"
                  value={form.name}
                  onChange={handleChange}
                  className="w-full min-h-11 bg-[var(--background)] border border-[var(--border)] rounded-xl px-4 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--placeholder)] transition-colors"
                  placeholder="Your full name"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="block text-xs font-bold text-[var(--foreground)] uppercase tracking-wider mb-2"
                >
                  Email Address *
                </label>
                <p id="contact-email-hint" className="text-xs text-[var(--muted-foreground)] mb-1.5">
                  We reply within 24 business hours.
                </p>
                <input
                  id="contact-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  aria-describedby="contact-email-hint"
                  value={form.email}
                  onChange={handleChange}
                  className="w-full min-h-11 bg-[var(--background)] border border-[var(--border)] rounded-xl px-4 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--placeholder)] transition-colors"
                  placeholder="you@example.com"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="block text-xs font-bold text-[var(--foreground)] uppercase tracking-wider mb-2"
                >
                  Subject
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  name="subject"
                  autoComplete="off"
                  value={form.subject}
                  onChange={handleChange}
                  className="w-full min-h-11 bg-[var(--background)] border border-[var(--border)] rounded-xl px-4 py-2.5 text-sm text-[var(--foreground)] placeholder:text-[var(--placeholder)] transition-colors"
                  placeholder="Subscription, refund, data request, or feedback"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="block text-xs font-bold text-[var(--foreground)] uppercase tracking-wider mb-2"
                >
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  value={form.message}
                  onChange={handleChange}
                  rows={5}
                  className="w-full bg-[var(--background)] border border-[var(--border)] rounded-xl px-4 py-3 text-sm text-[var(--foreground)] placeholder:text-[var(--placeholder)] transition-colors resize-y"
                  placeholder="How can we help?"
                  required
                />
              </div>

              {error && (
                <p role="alert" className="text-xs font-bold text-[var(--error)]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full min-h-11 py-3 px-5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] disabled:opacity-50 text-[var(--primary-foreground)] rounded-xl font-bold text-sm transition-colors flex items-center justify-center gap-2"
              >
                <Send className="h-4 w-4" />
                {submitting ? 'Sending...' : 'Send Message'}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
};

export default ContactPage;
