// Campus page queries intentionally use inferred database row types; avoid explicit `any`.
import Link from "next/link";
import { getDb } from "@/lib/db";
export const dynamic = "force-dynamic";
const campuses = [
 {number:"01",name:"Feza Boys",slug:"feza-boys",detail:"Student elections for Feza Boys campus."},
 {number:"02",name:"Feza Girls",slug:"feza-girls",detail:"Student elections for Feza Girls campus."},
 {number:"03",name:"Feza Primary",slug:"feza-primary",detail:"Student elections for Feza Primary campus."}
];
export default async function HomePage() {
 const sql=getDb();
 const rows=await sql`SELECT c.slug,e.id AS election_id,e.name AS election_name,e.status,e.opens_at,e.closes_at FROM campuses c LEFT JOIN LATERAL (SELECT id,name,status,opens_at,closes_at FROM elections WHERE campus_id=c.id ORDER BY created_at DESC LIMIT 1) e ON true ORDER BY c.name`;
 const bySlug=new Map(rows.map((r)=>[r.slug,r]));
 return <main className="site-shell">
  <header className="topbar"><Link className="brand" href="/" aria-label="Feza Vote home"><span className="brand-mark">F</span><span>FEZA<span style={{color:"#f47b20"}}>VOTE</span></span></Link><span className="nav-note">A voice for every student.</span></header>
  <section className="hero"><div><span className="eyebrow">Student elections, reimagined</span><h1>Your voice.<br/><span>Your choice.</span><br/>Your Feza.</h1><p className="hero-copy">A simple, modern voting experience built for the Feza School community. Choose your campus and take part in shaping your student leadership.</p><a className="primary-link" href="#campuses">Choose your campus <span aria-hidden="true">→</span></a></div>
  <div className="hero-art" aria-label="Animated ballot papers dropping into a ballot box" role="img"><div className="art-glow"/><div className="paper paper-two" aria-hidden="true"><div className="paper-line"/><div className="paper-line short"/><div className="paper-line"/><div className="paper-check"/><div className="paper-line short"/><div className="paper-line"/></div><div className="paper paper-three" aria-hidden="true"><div className="paper-line"/><div className="paper-line short"/><div className="paper-line"/><div className="paper-check"/><div className="paper-line short"/><div className="paper-line"/></div><div className="paper" aria-hidden="true"><div className="paper-line"/><div className="paper-line short"/><div className="paper-line"/><div className="paper-check"/><div className="paper-line short"/><div className="paper-line"/></div><div className="ballot-box"><div className="ballot-slot"/></div><span className="art-caption">Every vote counts</span></div></section>
  <section className="campus-section" id="campuses"><div className="section-inner"><div className="section-heading"><span className="eyebrow">One school community</span><h2>Select your campus</h2><p>Choose the campus where you are registered to vote.</p></div>
  <div className="campus-grid">{campuses.map(c=>{const e=bySlug.get(c.slug);const active=e?.status==="open";const label=active?"ELECTION ACTIVE":e?.status==="closed"||e?.status==="published"?"ELECTION CLOSED":"INACTIVE";return <a className="campus-card" href={`/${c.slug}`} key={c.slug} aria-label={`Open ${c.name} election page`}><span className="campus-number">CAMPUS {c.number}</span><span className="card-arrow" aria-hidden="true">↗</span><h3>{c.name}</h3><p>{c.detail}</p><span style={{display:"inline-flex",alignItems:"center",gap:8,marginTop:12,fontSize:12,fontWeight:800,letterSpacing:".06em",color:active?"#16a36a":"#b66a35"}}><span aria-hidden="true" style={{width:9,height:9,borderRadius:"50%",background:active?"#20c77a":"#a6a6a6",display:"inline-block"}}/>{label}</span><span style={{display:"block",fontSize:12,opacity:.75,marginTop:8}}>{e?.election_name??"No election has been created yet"}</span><span style={{display:"block",fontSize:12,fontWeight:700,marginTop:12}}>Open campus election page →</span></a>})}</div></div></section>
  <footer className="footer"><span>© {new Date().getFullYear()} Feza Vote</span><span>Designed for the Feza School community</span></footer>
 </main>;
}
