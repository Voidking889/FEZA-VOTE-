import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import CampusTokenEntry from "./token-entry";
export const dynamic = "force-dynamic";
const campusNames: Record<string,string> = {"feza-boys":"Feza Boys","feza-girls":"Feza Girls","feza-primary":"Feza Primary"};
export default async function CampusPage({params}:{params:Promise<{campus:string}>}) {
  const {campus}=await params; const name=campusNames[campus]; if(!name) notFound();
  const sql=getDb();
  const rows=await sql`SELECT e.id,e.name,e.status,e.opens_at,e.closes_at,e.registration_opens_at,e.registration_closes_at,e.results_visibility,t.total_voters,t.voted,t.turnout_pct,
    (e.id IS NOT NULL AND e.status IN ('draft','scheduled')
      AND (e.registration_opens_at IS NULL OR e.registration_opens_at<=now())
      AND (e.registration_closes_at IS NULL OR e.registration_closes_at>now())) AS registration_open
    FROM campuses c
    LEFT JOIN LATERAL (SELECT * FROM elections WHERE campus_id=c.id ORDER BY created_at DESC LIMIT 1) e ON true
    LEFT JOIN LATERAL (SELECT COUNT(*)::bigint AS total_voters, COUNT(*) FILTER (WHERE used_at IS NOT NULL)::bigint AS voted, CASE WHEN COUNT(*)=0 THEN 0::numeric ELSE ROUND(100.0*COUNT(*) FILTER (WHERE used_at IS NOT NULL)/COUNT(*),2) END AS turnout_pct FROM voting_tokens WHERE election_id=e.id) t ON true WHERE c.slug=${campus} LIMIT 1`;
  const election=rows[0];
  const status=String(election?.status ?? "not_created");
  const isOpen=status==="open";
  const registrationOpen=Boolean(election?.registration_open);
  const label=isOpen?"Voting is open":status==="published"?"Results published":status==="scheduled"?"Election scheduled":status==="closed"?"Voting closed":status==="draft"?"Election being prepared":"No active election";
  return <main style={{minHeight:"100vh",background:"#101820",color:"#f7f8fa",padding:"24px 18px"}}><div style={{maxWidth:980,margin:"auto"}}><Link href="/" style={{color:"#ff9a50",fontWeight:900}}>← FEZA VOTE</Link><section style={{padding:"64px 0 34px"}}><p style={{color:"#ffad70",letterSpacing:".16em",fontSize:12,fontWeight:800}}>CAMPUS ELECTION PORTAL</p><h1 style={{fontSize:"clamp(38px,8vw,64px)",letterSpacing:"-.06em",margin:"10px 0"}}>{name}</h1><p style={{color:"#aeb9c2",fontSize:17}}>Your campus. Your leaders. Your voice.</p></section><section style={{padding:24,border:"1px solid #ffffff20",borderRadius:20,background:"#17232d"}}><p style={{color:"#ffad70",fontWeight:800,fontSize:12,letterSpacing:".12em"}}>ELECTION STATUS</p><h2 style={{fontSize:27,margin:"8px 0"}}>{label}</h2><p style={{color:"#aeb9c2"}}>{election?.name ?? "Election information will appear here when an administrator creates an election."}</p>{isOpen&&election?.results_visibility!=="hidden"?<div style={{display:"flex",gap:22,flexWrap:"wrap",marginTop:22}}><div><strong style={{fontSize:28}}>{Number(election?.voted??0)}</strong><p style={{color:"#9aa8b3",margin:"4px 0"}}>Votes cast</p></div><div><strong style={{fontSize:28}}>{Number(election?.turnout_pct??0)}%</strong><p style={{color:"#9aa8b3",margin:"4px 0"}}>Turnout</p></div></div>:null}{status==="published"?<p style={{color:"#7ee3b0"}}>Final results are available through the official campus results page when published.</p>:null}</section>
  {registrationOpen ? <section style={{marginTop:22,padding:22,border:"1px solid #ff8b3566",borderRadius:18,background:"#17232d"}}><h2 style={{marginTop:0,color:"#ffad70"}}>Candidate registration is open</h2><p style={{color:"#aeb9c2",lineHeight:1.6}}>Submit your application to stand for an election position.</p><Link href={`/${campus}/candidate-registration`} style={{display:"inline-flex",padding:"13px 18px",borderRadius:12,background:"linear-gradient(135deg,#ff9a50,#f36c12)",color:"#111820",fontWeight:950,textDecoration:"none"}}>Candidate registration →</Link></section> : null}
  {isOpen ? <CampusTokenEntry campus={campus} /> : null}
  <p style={{color:"#71818c",fontSize:12,marginTop:38}}>FEZA VOTE · Secure campus election platform</p></div></main>;
}
