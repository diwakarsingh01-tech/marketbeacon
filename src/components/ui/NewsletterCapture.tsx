import React, { useState } from 'react';
import { Mail, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import { getApiUrl } from '../../lib/api-utils';
import { toast } from 'sonner';

interface NewsletterCaptureProps {
  segment?: string;
  className?: string;
}

export const NewsletterCapture: React.FC<NewsletterCaptureProps> = ({
  segment = 'blog',
  className = ''
}) => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setError('Enter a valid email');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${getApiUrl()}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), segment })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setSubmitted(true);
        setEmail('');
        toast.success(data.duplicate ? 'Already subscribed!' : 'Thanks for subscribing!');
      } else {
        setError(data.error || 'Something went wrong');
      }
    } catch {
      setError('Network error. Try again.');
    } finally {
      setLoading(false);
    }
  };

  if (submitted) {
    return (
      <div className={`bg-[var(--secondary)] border border-[var(--border)] rounded-2xl p-6 text-center ${className}`}>
        <CheckCircle className="w-10 h-10 text-[var(--primary)] mx-auto mb-3" />
        <p className="text-[var(--foreground)] font-semibold">You're on the list!</p>
        <p className="text-[var(--muted-foreground)] text-sm mt-1">We'll send you weekly educational research updates.</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className={`bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 space-y-4 ${className}`}>
      <div className="text-center space-y-1">
        <p className="text-xs font-bold text-[var(--primary)] uppercase tracking-wider">Weekly Research Digest</p>
        <h3 className="text-lg font-black text-[var(--foreground)]">Get ABCD levels, audit updates &amp; market notes in your inbox.</h3>
        <p className="text-xs text-[var(--muted-foreground)]">Educational research updates only. No spam. Unsubscribe anytime.</p>
      </div>
      <div className="relative">
        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--muted-foreground)]" />
        <label htmlFor={`newsletter-email-${segment}`} className="sr-only">Email address</label>
        <input
          id={`newsletter-email-${segment}`}
          type="email"
          value={email}
          onChange={(e) => { setEmail(e.target.value); setError(''); }}
          placeholder="your@email.com"
          disabled={loading}
          className="w-full min-h-11 pl-10 pr-4 py-3 bg-[var(--background)] border border-[var(--border)] rounded-xl text-sm font-medium text-[var(--foreground)] placeholder:text-[var(--placeholder)] disabled:opacity-50"
          autoComplete="email"
        />
      </div>
      <button
        type="submit"
        disabled={loading || !email}
        className="w-full min-h-11 py-3 bg-[var(--primary)] hover:bg-[var(--primary-hover)] disabled:opacity-50 disabled:cursor-not-allowed text-[var(--primary-foreground)] rounded-xl text-xs font-bold uppercase tracking-wider transition-all active:scale-[0.98] flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Subscribing...
          </>
        ) : (
          'Subscribe Free'
        )}
      </button>
      {error && (
        <p className="text-xs text-[var(--error)] font-medium text-center flex items-center justify-center gap-1" role="alert">
          <AlertCircle className="w-3.5 h-3.5" /> {error}
        </p>
      )}
      <p className="text-xs text-[var(--muted-foreground)] text-center">
        By subscribing you agree to our <a href="/privacy-policy" className="underline hover:text-[var(--primary)]">Privacy Policy</a>.
      </p>
    </form>
  );
};

export default NewsletterCapture;