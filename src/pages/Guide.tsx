import React, { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Compass, Play } from 'lucide-react';
import SEO from '../components/SEO';
import { useAuth } from '../context/AuthContext';
import { useTour } from '../context/TourContext';

const GuidePage: React.FC = () => {
  const { user, loading } = useAuth();
  const { startTour } = useTour();
  const navigate = useNavigate();
  const location = useLocation();

  const launch = () => {
    if (!user) {
      navigate('/login?return=/guide?tour=start', {
        state: { from: { pathname: '/guide', search: '?tour=start' } },
      });
      return;
    }
    startTour(0);
  };

  useEffect(() => {
    const shouldStart = new URLSearchParams(location.search).get('tour') === 'start';
    if (!loading && user && shouldStart) {
      startTour(0);
    }
  }, [loading, location.search, startTour, user]);

  return (
    <div className="relative flex min-h-[calc(100vh-5rem)] items-center justify-center overflow-hidden bg-[var(--background)] text-[var(--foreground)] px-4 py-16">
      <SEO
        title="Website Tour — MarketBeacon Pro"
        description="Start the interactive MarketBeacon Pro website tour."
        url="/guide"
      />
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="home-hero-glow absolute left-1/2 top-1/2 h-[30rem] w-[30rem] -translate-x-1/2 -translate-y-1/2 rounded-full" />
        <div className="home-hero-grid absolute inset-0 opacity-60" />
      </div>

      <motion.section
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-xl rounded-3xl border border-[var(--border)] bg-[var(--card)] p-7 text-center shadow-xl sm:p-10"
      >
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--secondary)]">
          <Compass className="h-8 w-8 text-[var(--primary)]" />
        </div>
        <p className="mt-6 text-xs font-black uppercase tracking-[0.2em] text-[var(--primary)]">
          Interactive website tour
        </p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-[var(--foreground)] sm:text-5xl">
          Learn inside the actual product.
        </h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-[var(--muted-foreground)] sm:text-base">
          The tour moves page by page, highlights the exact control to use, and places its instructions beside that control.
        </p>
        <button
          type="button"
          onClick={launch}
          className="group mt-8 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-2xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] px-6 text-sm font-black text-[var(--primary-foreground)] transition-colors"
        >
          <Play className="h-5 w-5 fill-current" />
          <span>{user ? 'Start website tour' : 'Sign in and start tour'}</span>
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
        </button>
        <p className="mt-4 text-xs text-[var(--muted-foreground)]">
          Use Back and Next buttons to move through the complete workflow.
        </p>
      </motion.section>
    </div>
  );
};

export default GuidePage;
