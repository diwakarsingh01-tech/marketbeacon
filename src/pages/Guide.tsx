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
      navigate('/login', { state: { from: { pathname: '/guide', search: '?tour=start' } } });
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
    <main className="relative flex min-h-[calc(100vh-5rem)] items-center justify-center overflow-hidden bg-[#020611] px-4 py-16 text-white">
      <SEO title="Website Tour — MarketBeacon Pro" description="Start the interactive MarketBeacon Pro website tour." url="/guide" />
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-1/2 h-[34rem] w-[34rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-400/10 blur-[120px]" />
        <div className="absolute inset-0 opacity-[0.035]" style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.5) 1px, transparent 1px)', backgroundSize: '48px 48px' }} />
      </div>

      <motion.section initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} className="relative w-full max-w-xl rounded-[2rem] border border-white/10 bg-white/[.045] p-7 text-center shadow-2xl backdrop-blur-xl sm:p-10">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-300/20 bg-emerald-400/10">
          <Compass className="h-8 w-8 text-emerald-300" />
        </div>
        <p className="mt-6 text-[11px] font-black uppercase tracking-[.25em] text-emerald-300">Interactive website tour</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight sm:text-5xl">Learn inside the actual product.</h1>
        <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-slate-300 sm:text-base">
          The tour moves page by page, highlights the exact control to use, and places its instructions beside that control.
        </p>
        <button onClick={launch} className="group mt-8 inline-flex min-h-14 w-full items-center justify-center gap-3 rounded-2xl bg-emerald-400 px-6 text-sm font-black text-slate-950 shadow-[0_18px_50px_rgba(52,211,153,.2)] transition hover:-translate-y-0.5 hover:bg-emerald-300">
          <Play className="h-5 w-5 fill-current" />
          {user ? 'Start website tour' : 'Sign in and start tour'}
          <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
        </button>
        <p className="mt-4 text-xs text-slate-500">Use Back and Next arrows to move through the complete workflow.</p>
      </motion.section>
    </main>
  );
};

export default GuidePage;
