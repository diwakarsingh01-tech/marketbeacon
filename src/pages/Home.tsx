import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, BarChart3, BookOpen, Check, ChevronRight, Database, Info, Layers3, Search, ShieldCheck, Target, TrendingUp, X } from 'lucide-react';
import SEO from '../components/SEO';
import { OrganizationSchema, SoftwareApplicationSchema, WebSiteSchema } from '../components/StructuredData';
import TopNav from '../components/layout/TopNav';
import MobileNav from '../components/layout/MobileNav';
import Footer from '../components/layout/Footer';
import { BASKETS } from '../data/stocks';

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [activeStage, setActiveStage] = useState(1);
  const symbols = useMemo(() => Array.from(new Set(Object.values(BASKETS).flat())).sort(), []);
  const suggestions = useMemo(() => {
    const normalized = query.trim().toUpperCase();
    if (normalized.length < 1) return [];
    return symbols.filter(symbol => symbol.includes(normalized)).slice(0, 7);
  }, [query, symbols]);

  const analyze = (symbol = query) => {
    const normalized = symbol.trim().toUpperCase().replace(/\.NS$/i, '');
    if (!normalized) return;
    setFocused(false);
    navigate(`/analysis/${encodeURIComponent(normalized)}/`);
  };

  return <div className="customer-shell min-h-screen bg-[var(--background)] text-[var(--foreground)]">
    <SEO title="Indian Stock Research, Made Understandable" description="Research Indian stocks with transparent fundamental audits, strategy conditions and portfolio rules. Educational research, not investment advice." url="/" />
    <OrganizationSchema />
    <WebSiteSchema />
    <SoftwareApplicationSchema />
    <TopNav />

    <main id="main-content" tabIndex={-1}>
      <section className="home-hero relative overflow-hidden px-4 sm:px-6 pt-12 sm:pt-20 pb-14 sm:pb-20">
        <div className="home-hero-grid absolute inset-0 -z-10" />
        <div className="home-hero-glow absolute -top-40 left-[40%] h-[520px] w-[520px] rounded-full -z-10" />
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[.9fr_1.1fr] gap-10 lg:gap-6 items-center">
          <div className="text-center lg:text-left relative z-10">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--card)] px-3 py-1.5 text-xs font-bold text-[var(--primary)] shadow-sm">
            <ShieldCheck className="w-4 h-4" /> Transparent, rules-based stock research
          </div>
          <h1 className="mt-6 text-4xl sm:text-6xl xl:text-7xl font-black tracking-tight leading-[1.02]">
            Understand a stock<br className="hidden sm:block" /> before you act.
          </h1>
          <p className="mt-6 max-w-xl mx-auto lg:mx-0 text-base sm:text-lg leading-relaxed text-[var(--muted-foreground)]">
            Search an Indian stock to see its fundamental audit, ownership context, strategy conditions and key risks in one structured research page.
          </p>

          <div className="relative max-w-xl mx-auto lg:mx-0 mt-9 text-left">
            <form onSubmit={event => { event.preventDefault(); analyze(); }} className="flex items-center gap-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 shadow-xl focus-within:border-[var(--primary)]">
              <Search className="ml-3 w-5 h-5 text-[var(--muted-foreground)] shrink-0" />
              <label htmlFor="home-stock-search" className="sr-only">Search by NSE stock symbol</label>
              <input id="home-stock-search" value={query} onChange={event => setQuery(event.target.value)} onFocus={() => setFocused(true)} placeholder="Search a stock, for example TCS or RELIANCE" autoComplete="off" className="min-w-0 flex-1 min-h-11 bg-transparent px-2 py-2 text-base font-semibold text-[var(--foreground)] outline-none placeholder:font-normal placeholder:text-[var(--placeholder)]" />
              {query && <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="min-w-11 min-h-11 flex items-center justify-center text-[var(--muted-foreground)] hover:text-[var(--foreground)]"><X className="w-4 h-4" /></button>}
              <button type="submit" className="min-h-11 rounded-xl bg-[var(--primary)] px-4 sm:px-6 text-sm font-bold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] transition-colors whitespace-nowrap">Analyze <ArrowRight className="hidden sm:inline ml-1 w-4 h-4" /></button>
            </form>
            {focused && suggestions.length > 0 && <div className="absolute top-full left-0 right-0 mt-2 rounded-2xl border border-[var(--border)] bg-[var(--card)] p-2 shadow-2xl z-30" role="listbox">{suggestions.map(symbol => <button key={symbol} type="button" role="option" onMouseDown={event => event.preventDefault()} onClick={() => analyze(symbol)} className="w-full min-h-11 rounded-xl px-4 py-2.5 flex items-center justify-between hover:bg-[var(--secondary)] text-left"><span className="font-black text-[var(--foreground)]">{symbol}</span><span className="flex items-center gap-1 text-xs font-semibold text-[var(--primary)]">Open audit <ChevronRight className="w-4 h-4" /></span></button>)}</div>}
          </div>

          <div className="mt-4 max-w-xl mx-auto lg:mx-0 rounded-2xl border border-[var(--border)] bg-[var(--secondary)] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-left">
            <div className="text-xs sm:text-sm leading-relaxed">
              <span className="font-bold text-[var(--foreground)]">Plans:</span>{' '}
              <span className="text-[var(--muted-foreground)]">Free ₹0 · Pro ₹99/mo · Alpha ₹199/mo · </span>
              <span className="font-bold text-[var(--primary)]">7-day trial: ALPHA7</span>
            </div>
            <Link to="/license-desk" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--card)] px-3.5 py-2 text-xs font-bold text-[var(--foreground)] hover:border-[var(--primary)] transition-colors whitespace-nowrap">
              Compare Plans <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="mt-4 flex flex-wrap justify-center lg:justify-start gap-x-5 gap-y-2 text-xs text-[var(--muted-foreground)]"><span>No card required to explore</span><span>Calculation date displayed</span><span>Educational research only</span></div>
          </div>
          <MarketResearchScene />
        </div>
      </section>

      <section className="immersive-section quest-section px-4 sm:px-6 py-16 border-y border-[var(--border)] bg-[var(--secondary)]">
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl"><div className="quest-badge">YOUR RESEARCH QUEST · STAGE {activeStage}/3</div><h2 className="mt-3 text-3xl sm:text-4xl font-black tracking-tight">From a ticker to an informed research decision</h2><p className="mt-3 text-[var(--muted-foreground)]">Choose each stage to explore the workflow. Complete all three on a live stock to build a research-ready view.</p></div>
          <div className="quest-progress mt-7" aria-label={`Research workflow stage ${activeStage} of 3`}><span style={{width:`${activeStage / 3 * 100}%`}} /></div>
          <div className="mt-8 grid md:grid-cols-3 gap-4">
            <Step active={activeStage===1} onClick={()=>setActiveStage(1)} number="1" icon={Search} title="Search" text="Find a company by its NSE symbol and open one consistent analysis page." />
            <Step active={activeStage===2} onClick={()=>setActiveStage(2)} number="2" icon={ShieldCheck} title="Understand" text="See which fundamental rules passed, which failed, and when the source data was calculated." />
            <Step active={activeStage===3} onClick={()=>setActiveStage(3)} number="3" icon={Target} title="Plan and track" text="Review strategy conditions, record your own decision and monitor it in your portfolio or journal." />
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-5 py-4"><div><p className="text-xs font-bold text-[var(--primary)]">MISSION {activeStage}</p><p className="text-sm text-[var(--muted-foreground)]">{activeStage===1?'Pick a familiar NSE symbol to begin.':activeStage===2?'Read every failed rule and confirm the data date.':'Write your thesis and decide what would invalidate it.'}</p></div>{activeStage<3?<button type="button" onClick={()=>setActiveStage(stage=>stage+1)} className="shrink-0 min-h-11 rounded-xl bg-[var(--foreground)] px-4 py-2 text-xs font-bold text-[var(--background)]">Next stage</button>:<a href="#home-stock-search" className="shrink-0 inline-flex items-center min-h-11 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-bold text-[var(--primary-foreground)]">Start research</a>}</div>
        </div>
      </section>

      <section className="immersive-section depth-field px-4 sm:px-6 py-16 sm:py-24">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-[.9fr_1.1fr] gap-10 items-center">
          <div><p className="text-sm font-bold text-[var(--primary)]">WHAT AN AUDIT EXPLAINS</p><h2 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight">A score with reasons behind it</h2><p className="mt-4 text-[var(--muted-foreground)] leading-relaxed">A number alone cannot help someone learn. Each audit should show the underlying checks, missing data, valuation context and strategy status.</p><Link to="/analysis/TCS/" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-5 py-3 text-sm font-bold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] transition-colors">View a TCS audit <ArrowRight className="w-4 h-4" /></Link></div>
          <div className="depth-card depth-card-feature rounded-3xl border border-[var(--border)] bg-[var(--card)] p-5 sm:p-7 shadow-xl">
            <div className="flex items-start justify-between gap-4"><div><div className="text-2xl font-black">TCS</div><div className="text-sm text-[var(--muted-foreground)]">Illustrative audit structure</div></div><div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-3 py-2 text-right"><div className="text-xs font-bold text-[var(--warning)]">REVIEW STATUS</div><div className="font-black text-[var(--foreground)]">Check the evidence</div></div></div>
            <div className="mt-6 grid sm:grid-cols-2 gap-3"><AuditLine good label="Fundamental quality" text="Rules and source values shown"/><AuditLine good label="Ownership context" text="Latest reported holdings"/><AuditLine label="Valuation" text="Compared with historical range"/><AuditLine label="Strategy condition" text="Active, waiting or invalidated"/></div>
            <div className="mt-5 rounded-2xl bg-[var(--secondary)] border border-[var(--border)] p-4 flex items-start gap-3"><Info className="w-5 h-5 text-[var(--info)] shrink-0"/><p className="text-sm text-[var(--muted-foreground)]"><b className="text-[var(--foreground)]">Every result needs context.</b> The live analysis page displays the available values and model output for the selected stock.</p></div>
          </div>
        </div>
      </section>

      <section className="immersive-section portfolio-world px-4 sm:px-6 py-16 sm:py-24 bg-slate-950 text-white">
        <div className="max-w-6xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-10 items-center"><div><p className="text-sm font-bold text-emerald-300">TRANSPARENT VERIFIABLE TRACK RECORD</p><h2 className="mt-2 text-3xl sm:text-4xl font-black tracking-tight">See the rules applied in public</h2><p className="mt-4 text-slate-300 leading-relaxed">Follow our ₹10 lakh educational model portfolio simulation and open paper-traded Put Premium log with recorded transactions, cash, realized P&amp;L, unrealized P&amp;L and calculation dates.</p><div className="mt-6 flex flex-wrap gap-3"><Link to="/model-portfolio" className="inline-flex min-h-11 items-center rounded-xl bg-emerald-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-emerald-300 transition-colors">Explore the model portfolio</Link><a href="/put-premium" className="inline-flex min-h-11 items-center rounded-xl border border-slate-600 px-5 py-3 text-sm font-bold text-white hover:bg-slate-900 transition-colors">Put Premium paper log</a><Link to="/methodology" className="inline-flex min-h-11 items-center rounded-xl border border-slate-700 px-5 py-3 text-sm font-bold text-slate-200 hover:bg-slate-900 transition-colors">Read methodology</Link></div></div><div className="grid grid-cols-2 gap-3"><Feature icon={Layers3} title="Recorded holdings" text="Position-level cost and model value"/><Feature icon={BarChart3} title="Clear P&L" text="Realized and unrealized separated"/><Feature icon={Database} title="Calculation date" text="Know when the model last ran"/><Feature icon={BookOpen} title="Published rules" text="Understand entry and exit logic"/></div></div>
        </div>
      </section>

      <section className="immersive-section tool-world px-4 sm:px-6 py-16 sm:py-24">
        <div className="max-w-6xl mx-auto"><div className="text-center max-w-2xl mx-auto"><p className="text-sm font-bold text-[var(--primary)]">TOOLS WITH A PURPOSE</p><h2 className="mt-2 text-3xl sm:text-4xl font-black">Use only what your task needs</h2><p className="mt-3 text-[var(--muted-foreground)]">Start with public stock research, then explore our directory, model portfolio, or authenticated workspace tools.</p></div><div className="mt-9 grid sm:grid-cols-2 lg:grid-cols-4 gap-4"><Tool icon={Search} title="Stock Directory" text="Browse audited NSE stocks by sector." to="/analysis/"/><Tool icon={TrendingUp} title="Free stock check" text="Search any company audit quickly." to="/check"/><Tool icon={BarChart3} title="Model Portfolio" text="Inspect open & closed model trades." to="/model-portfolio"/><Tool icon={BookOpen} title="Research Blog" text="Read guides on rules & SEBI scope." to="/blog/"/></div></div>
      </section>

      <section className="immersive-section px-4 sm:px-6 pb-20"><div className="depth-card final-mission max-w-5xl mx-auto rounded-[28px] border border-[var(--border)] p-7 sm:p-10 text-center"><div className="quest-badge mx-auto">MISSION READY</div><h2 className="mt-3 text-2xl sm:text-4xl font-black">Begin with one stock you already know</h2><p className="mt-3 text-[var(--muted-foreground)]">Review the evidence, understand the terminology and decide whether the deeper tools are useful to you.</p><div className="mt-6 flex flex-wrap items-center justify-center gap-3"><a href="#home-stock-search" onClick={event => { event.preventDefault(); document.getElementById('home-stock-search')?.focus(); }} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--primary)] px-6 py-3 text-sm font-bold text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] transition-colors">Start your first audit <Search className="w-4 h-4" /></a><Link to="/license-desk" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)] px-6 py-3 text-sm font-bold text-[var(--foreground)] hover:border-[var(--primary)] transition-colors">Free ₹0 · Pro ₹99 · Alpha ₹199</Link></div></div></section>
    </main>
    <Footer />
    <MobileNav />
  </div>;
};

const Step = ({number,icon:Icon,title,text,active,onClick}:any) => <button type="button" onClick={onClick} aria-pressed={active} className={`depth-card rounded-2xl border bg-[var(--card)] p-6 text-left transition-all ${active?'border-[var(--primary)] ring-2 ring-[var(--primary)]/20 shadow-xl':'border-[var(--border)]'}`}><div className="flex items-center justify-between"><div className={`w-11 h-11 rounded-xl flex items-center justify-center ${active?'bg-[var(--primary)] text-[var(--primary-foreground)]':'bg-[var(--secondary)] text-[var(--primary)]'}`}><Icon className="w-5 h-5"/></div><span className={`text-3xl font-black ${active?'text-[var(--primary)]':'text-[var(--border-secondary)]'}`}>{number}</span></div><h3 className="mt-5 text-xl font-black text-[var(--foreground)]">{title}</h3><p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">{text}</p><span className="mt-4 block text-xs font-bold text-[var(--primary)]">{active?'Stage selected':'Explore stage'}</span></button>;
const AuditLine = ({good=false,label,text}:any) => <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 flex gap-3"><div className={`mt-0.5 w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-[var(--secondary)] ${good?'text-[var(--success)]':'text-[var(--info)]'}`}>{good?<Check className="w-4 h-4"/>:<Info className="w-4 h-4"/>}</div><div><div className="font-bold text-[var(--foreground)]">{label}</div><div className="mt-1 text-xs text-[var(--muted-foreground)]">{text}</div></div></div>;
const Feature = ({icon:Icon,title,text}:any) => <div className="depth-card dark-depth-card rounded-2xl border border-slate-800 bg-slate-900 p-5"><Icon className="w-5 h-5 text-emerald-300"/><h3 className="mt-4 font-black text-white">{title}</h3><p className="mt-1 text-xs leading-relaxed text-slate-300">{text}</p></div>;
const Tool = ({icon:Icon,title,text,to}:any) => <Link to={to} className="depth-card group rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 hover:border-[var(--primary)] hover:shadow-lg transition-all"><Icon className="w-5 h-5 text-[var(--primary)]"/><h3 className="mt-4 font-black text-[var(--foreground)] group-hover:text-[var(--primary)]">{title}</h3><p className="mt-2 text-sm text-[var(--muted-foreground)]">{text}</p><span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[var(--foreground)]">Open <ArrowRight className="w-4 h-4"/></span></Link>;

const MarketResearchScene = () => {
  const move = (event: React.MouseEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    event.currentTarget.style.setProperty('--scene-x', `${x * 7}deg`);
    event.currentTarget.style.setProperty('--scene-y', `${y * -6}deg`);
  };
  const reset = (event: React.MouseEvent<HTMLDivElement>) => {
    event.currentTarget.style.setProperty('--scene-x', '0deg');
    event.currentTarget.style.setProperty('--scene-y', '0deg');
  };

  return <div className="market-scene" onMouseMove={move} onMouseLeave={reset} aria-label="Animated preview of the MarketBeacon research workflow">
    <div className="market-scene-stage">
      <div className="scene-orbit scene-orbit-one" />
      <div className="scene-orbit scene-orbit-two" />
      <div className="scene-card scene-card-main">
        <div className="flex items-center justify-between"><div><p className="scene-eyebrow">MARKETBEACON AUDIT</p><h2 className="mt-1 text-2xl font-black text-white">TCS</h2></div><div className="scene-score"><span>78</span><small>/100</small></div></div>
        <div className="scene-chart" aria-hidden="true"><svg viewBox="0 0 420 120" preserveAspectRatio="none"><defs><linearGradient id="chartFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#34d399" stopOpacity=".36"/><stop offset="1" stopColor="#34d399" stopOpacity="0"/></linearGradient></defs><path className="scene-chart-fill" d="M0 98 C32 92 38 78 68 83 S110 100 139 69 S188 61 213 73 S257 52 280 55 S323 22 348 35 S386 29 420 10 L420 120 L0 120Z"/><path className="scene-chart-line" d="M0 98 C32 92 38 78 68 83 S110 100 139 69 S188 61 213 73 S257 52 280 55 S323 22 348 35 S386 29 420 10"/></svg></div>
        <div className="grid grid-cols-3 gap-2"><SceneMetric label="Quality" value="Passed" tone="green"/><SceneMetric label="Ownership" value="Reported" tone="blue"/><SceneMetric label="Valuation" value="Review" tone="amber"/></div>
        <div className="mt-4 flex items-center gap-2 text-xs text-slate-300"><Database className="w-3.5 h-3.5"/> Source values and calculation date shown</div>
      </div>
      <div className="scene-card scene-card-search"><Search className="w-4 h-4 text-emerald-400"/><div><small>SCREEN</small><strong>Find a match</strong></div></div>
      <div className="scene-card scene-card-track"><Target className="w-4 h-4 text-blue-400"/><div><small>TRACK</small><strong>Follow the thesis</strong></div></div>
      <div className="scene-card scene-card-risk"><ShieldCheck className="w-4 h-4 text-amber-400"/><div><small>RISK CHECK</small><strong>Read the evidence</strong></div></div>
      <div className="scene-node scene-node-a"/><div className="scene-node scene-node-b"/><div className="scene-node scene-node-c"/>
    </div>
    <p className="mt-4 text-center text-xs font-semibold text-[var(--muted-foreground)]">Move your pointer to explore the research layers</p>
  </div>;
};

const SceneMetric = ({label,value,tone}:any) => <div className={`scene-metric scene-metric-${tone}`}><small>{label}</small><strong>{value}</strong></div>;
export default HomePage;
