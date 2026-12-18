import Link from "next/link";
import { headers } from "next/headers";
import { notFound,redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
export const dynamic="force-dynamic";
const names:Record<string,string>={"feza-boys":"Feza Boys","feza-girls":"Feza Girls","feza-primary":"Feza Primary"};
export default async function CampusAdminPage({params}:{params:Promise<{campus:string}>}) {
 const {campus}=await params; if(!names[campus]) notFound();
 const h=await headers(); const session=await getAdminSession(new Request("https://feza-vote.internal/admin",{headers:h})); if(!session) redirect("/admin/login");
 if(session.role!=="super_admin"&&session.electionCampusSlug!==campus) notFound();
 const sql=getDb(); const rows=await sql`SELECT e.id,e.name,e.status,e.opens_at,e.closes_at,t.total_voters,t.voted,t.turnout_pct,(SELECT count(*) FROM positions p WHERE p.election_id=e.id) AS positions,(SELECT count(*) FROM candidates c WHERE c.election_id=e.id AND c.status='pending') AS pending_candidates FROM campuses c LEFT JOIN LATERAL (SELECT * FROM elections WHERE campus_id=c.id ORDER BY created_at DESC LIMIT 1) e ON true LEFT JOIN election_turnout t ON t.election_id=e.id WHERE c.slug=${campus} LIMIT 1`;
 const e=rows[0]; const sections=[["settings","Election settings","Schedule, campus identity and results visibility"],["positions","Positions","Manage elected offices and ballot rules"],["candidates","Candidates","Review candidate applications"],["voters","Voters","Eligible voters and voter records"],["control","Election control","Open, close and publish elections"],["results","Results","Election totals and winner reports"],["audit","Audit log","Administrative activity history"]];
 return <main style={{minHeight:"100vh",background:"#101820",color:"#f7f8fa",padding:22}}><div style={{maxWidth:1050,margin:"auto"}}><header style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><Link href="/admin" style={{color:"#ff9a50",fontWeight:900}}>← Admin home</Link><form action="/api/admin/logout" method="post"><button style={btn}>Sign out</button></form></header><p style={eyebrow}>CAMPUS ADMINISTRATION</p><h1 style={{fontSize:42,margin:"8px 0"}}>{names[campus]}</h1><p style={{color:"#9aa8b3"}}>{e?.name??"No election created yet"} · {String(e?.status??"not_created").replace("_"," ")}</p><section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(145px,1fr))",gap:12,margin:"28px 0"}}>{[["Eligible voters",e?.total_voters??0],["Votes cast",e?.voted??0],["Turnout",String(e?.turnout_pct??0)+"%"],["Positions",e?.positions??0],["Pending candidates",e?.pending_candidates??0]].map(([k,v])=><article key={String(k)} style={metric}><span style={{color:"#9aa8b3",fontSize:12}}>{k}</span><strong style={{fontSize:27,marginTop:8}}>{String(v)}</strong></article>)}</section><h2 style={{margin:"30px 0 14px"}}>Manage campus</h2><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(230px,1fr))",gap:12}}>{sections.map(([slug,title,desc])=><Link key={slug} href={`/admin/${campus}/${slug}`} style={tile}><strong>{title} ↗</strong><span style={{color:"#9aa8b3",fontSize:13,lineHeight:1.5}}>{desc}</span></Link>)}</div></div></main>;
}
const eyebrow={color:"#ffad70",fontSize:12,fontWeight:800,letterSpacing:".15em",marginTop:48};
const metric={padding:18,border:"1px solid #ffffff18",borderRadius:14,background:"#17232d",display:"flex",flexDirection:"column" as const};
const tile={display:"flex",flexDirection:"column" as const,gap:9,padding:20,border:"1px solid #ffffff18",borderRadius:14,background:"#17232d"};
const btn={border:"1px solid #ffffff30",background:"transparent",color:"#f7f8fa",borderRadius:9,padding:"9px 14px"};
