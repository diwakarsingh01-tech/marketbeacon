import {
  Home,
  Search,
  Zap,
  TrendingUp,
  BarChart3,
  Briefcase,
  BookOpen,
  Layers3,
  GraduationCap,
  HelpCircle,
  User,
  CreditCard,
  Bot,
  ShieldCheck,
  FlaskConical,
  Activity,
  FileText,
} from 'lucide-react';

export const navigation = [
  {
    title: 'Discover & research',
    items: [
      { path: '/app', label: 'Dashboard', description: 'Your research overview', icon: Home },
      { path: '/analysis/', label: 'Stock directory', description: 'Browse audited NSE companies', icon: Search },
      { path: '/check', label: 'Stock checker', description: 'Look up one company score', icon: Search },
      { path: '/screener', label: 'Screener', description: 'Filter and compare stocks', icon: FlaskConical },
      { path: '/alpha-hub', label: 'Alpha Hub', description: 'Explore strategy conditions', icon: Zap },
      { path: '/short-term', label: 'Short term', description: 'Review setups and entry levels', icon: TrendingUp },
      { path: '/charts', label: 'Charts', description: 'Study prices and indicators', icon: BarChart3 },
    ],
  },
  {
    title: 'Plan & track',
    items: [
      { path: '/portfolio', label: 'My portfolio', description: 'Your holdings and allocation', icon: Briefcase },
      { path: '/trades', label: 'Trade journal', description: 'Your decisions and outcomes', icon: BookOpen },
      {
        path: '/model-portfolio',
        label: 'Model portfolio',
        description: 'Educational simulation, not your holdings',
        icon: Layers3,
      },
    ],
  },
  {
    title: 'Learn & get help',
    items: [
      { path: '/blog/', label: 'Research blog', description: 'Guides on screening & risk', icon: FileText },
      { path: '/methodology', label: 'Methodology', description: 'Audit rules & backtest assumptions', icon: BookOpen },
      { path: '/guide', label: 'Website tour', description: 'Explore the tools step by step', icon: HelpCircle },
      { path: '/education', label: 'Learning centre', description: 'Strategies and practical lessons', icon: GraduationCap },
      { path: '/ai-assistant', label: 'Beacon AI', description: 'Research assistant · Beta', icon: Bot },
      { path: '/connect', label: 'System status', description: 'Check live API & service health', icon: Activity },
      { path: '/contact', label: 'Help & contact', description: 'Get support or report a problem', icon: HelpCircle },
    ],
  },
  {
    title: 'Your account',
    items: [
      { path: '/profile', label: 'Profile & security', description: 'Manage your account', icon: User },
      { path: '/license-desk', label: 'Plans & billing', description: 'Access, payments and subscriptions', icon: CreditCard },
    ],
  },
];

export const adminNavigation = {
  title: 'Administration',
  items: [
    { path: '/admin', label: 'Admin overview', description: 'Members and operations', icon: ShieldCheck },
    { path: '/admin/growth-lab', label: 'Growth Lab', description: 'Quarterly research tools', icon: FlaskConical },
  ],
};
