import { Link, useNavigate } from 'react-router-dom';
import SEO from '../components/SEO';
import TopNav from '../components/layout/TopNav';
import Footer from '../components/layout/Footer';
import MobileNav from '../components/layout/MobileNav';

export default function NotFound() {
  const navigate = useNavigate();

  return (
    <div className="customer-shell min-h-screen flex flex-col bg-[var(--background)] text-[var(--foreground)]">
      <SEO title="Page Not Found" description="The page you're looking for doesn't exist." noindex />
      <TopNav />
      <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col items-center justify-center px-4 py-16 text-center">
        <div className="mb-4">
          <span className="text-7xl font-black text-[var(--muted-foreground)] tracking-tighter">404</span>
        </div>
        <h1 className="mb-2 text-2xl sm:text-3xl font-black text-[var(--foreground)]">Page Not Found</h1>
        <p className="mb-8 max-w-md text-sm text-[var(--muted-foreground)]">
          The page you are looking for does not exist or has been moved. Try searching a stock or returning to the main pages below.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="min-h-11 rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-6 py-3 text-xs font-bold text-[var(--foreground)] uppercase tracking-wider hover:border-[var(--primary)] transition-colors"
          >
            Go Back
          </button>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="min-h-11 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] px-6 py-3 text-xs font-bold text-[var(--primary-foreground)] uppercase tracking-wider transition-colors shadow-sm"
          >
            Return Home
          </button>
        </div>
        <div className="mt-8 flex flex-wrap justify-center gap-4 text-xs font-bold text-[var(--primary)]">
          <Link to="/analysis/" className="underline min-h-11 inline-flex items-center px-2">Stock Directory</Link>
          <Link to="/model-portfolio" className="underline min-h-11 inline-flex items-center px-2">Model Portfolio</Link>
          <Link to="/license-desk" className="underline min-h-11 inline-flex items-center px-2">Plans &amp; Pricing</Link>
          <Link to="/blog/" className="underline min-h-11 inline-flex items-center px-2">Research Blog</Link>
        </div>
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
