import { NavLink } from 'react-router-dom';
import { Home, Search, Briefcase, BookOpen, Menu, Layers3 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function MobileNav() {
  const { user } = useAuth();
  const items = user
    ? [
        { path: '/app', label: 'Home', icon: Home },
        { path: '/screener', label: 'Screener', icon: Search },
        { path: '/portfolio', label: 'Portfolio', icon: Briefcase },
        { path: '/trades', label: 'Journal', icon: BookOpen },
      ]
    : [
        { path: '/', label: 'Home', icon: Home },
        { path: '/analysis/', label: 'Stocks', icon: Search },
        { path: '/model-portfolio', label: 'Model', icon: Layers3 },
        { path: '/blog/', label: 'Blog', icon: BookOpen },
      ];

  return (
    <nav aria-label="Quick navigation" className="customer-bottom-nav md:hidden">
      {items.map(item => (
        <NavLink
          end
          key={item.path}
          to={item.path}
          className={({ isActive }) => (isActive ? 'is-active' : '')}
        >
          <item.icon size={20} />
          <span>{item.label}</span>
        </NavLink>
      ))}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event('mb-open-navigation'))}
        aria-label="Open all navigation"
      >
        <Menu size={20} />
        <span>Menu</span>
      </button>
    </nav>
  );
}
