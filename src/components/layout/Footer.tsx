import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ShieldCheck } from 'lucide-react';
import BrandLogo from '../brand/BrandLogo';
import { WHATSAPP_BASE } from '../../lib/constants';

const Footer: React.FC = () => <footer className="mt-auto border-t border-slate-200 bg-white px-4 sm:px-6 py-12">
  <div className="max-w-6xl mx-auto">
    <div className="grid sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr] gap-9">
      <div><BrandLogo variant="light" size={28}/><p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-600">Rules-based Indian stock research that explains fundamental checks, strategy conditions and portfolio decisions.</p><div className="mt-4 inline-flex items-start gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-950"><ShieldCheck className="w-4 h-4 shrink-0"/>Educational research only. MarketBeacon is not a SEBI-registered investment adviser.</div></div>
      <FooterGroup title="Research" links={[["Stock checker","/check"],["Model portfolio","/model-portfolio"],["Methodology","/methodology"],["Quick guide","/guide"]]}/>
      <FooterGroup title="Company" links={[["About","/about"],["Contact","/contact"],["Pricing","/license-desk"],["Blog","/blog"]]}/>
      <div><h2 className="text-sm font-black text-slate-900">Support</h2><ul className="mt-4 space-y-3 text-sm text-slate-600"><li><a href={WHATSAPP_BASE} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-700">WhatsApp <ArrowUpRight className="w-3 h-3"/></a></li><li><a href="https://t.me/+bANpkxNzTvdmYmI9" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 hover:text-emerald-700">Telegram <ArrowUpRight className="w-3 h-3"/></a></li><li><Link to="/privacy-policy" className="hover:text-emerald-700">Privacy</Link></li><li><Link to="/terms" className="hover:text-emerald-700">Terms</Link></li><li><Link to="/disclaimer" className="hover:text-emerald-700">Risk disclosure</Link></li></ul></div>
    </div>
    <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col sm:flex-row gap-2 justify-between text-xs text-slate-500"><span>© 2026 MarketBeacon Pro</span><span>Prices and model outputs may be delayed. Verify information before making financial decisions.</span></div>
  </div>
</footer>;

const FooterGroup = ({title,links}:{title:string;links:string[][]}) => <div><h2 className="text-sm font-black text-slate-900">{title}</h2><ul className="mt-4 space-y-3 text-sm text-slate-600">{links.map(([label,to])=><li key={to}><Link to={to} className="hover:text-emerald-700">{label}</Link></li>)}</ul></div>;
export default Footer;
export { Footer };
