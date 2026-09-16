import { useState } from 'react';
import { Link, Outlet } from 'react-router-dom';
import TopNav from './TopNav';
import MobileNav from './MobileNav';
import FeedbackModal from '../ui/FeedbackModal';
import { MessageSquarePlus, X } from 'lucide-react';
export default function AppLayout() {
 const [feedback,setFeedback]=useState(false);
 const [notice,setNotice]=useState(()=>localStorage.getItem('mb_sebi_banner_dismissed')!=='true');
 return <div className="customer-shell min-h-dvh bg-[var(--bg-primary)]"><TopNav/>
 {notice && <div className="customer-notice"><span>Educational research. MarketBeacon is not a SEBI-registered adviser. <Link to="/disclaimer">Read disclaimer</Link></span><button aria-label="Dismiss research notice" onClick={()=>{setNotice(false);localStorage.setItem('mb_sebi_banner_dismissed','true');}}><X size={16}/></button></div>}
 <main id="main-content" tabIndex={-1} className="customer-content"><Outlet/></main>
 <div className="customer-help"><Link to="/guide">Take a tour</Link><button onClick={()=>setFeedback(true)}><MessageSquarePlus size={16}/> Send feedback</button></div>
 <MobileNav/><FeedbackModal isOpen={feedback} onClose={()=>setFeedback(false)}/></div>;
}
