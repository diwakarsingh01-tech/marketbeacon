import { Outlet } from 'react-router-dom';
import TopNav from './TopNav';
import Footer from './Footer';
import MobileNav from './MobileNav';

export default function PublicLayout() {
  return (
    <div className="customer-shell min-h-dvh flex flex-col bg-[var(--background)] text-[var(--foreground)]">
      <TopNav />
      <main id="main-content" tabIndex={-1} className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <MobileNav />
    </div>
  );
}
