import Link from "next/link";
import {headers} from "next/headers";
import {notFound,redirect} from "next/navigation";
import {getAdminSession} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";
import TokenAdminPanel from "../tokens/token-admin-panel";
import CandidateReviewPanel from "./candidate-review-panel";
import PositionManager from "./position-manager";
import ElectionControlPanel from "./election-control-panel";
import RegistrationControlPanel from "./registration-control-panel";
export const dynamic="force-dynamic";
const campuses:Record<string,string>={"feza-boys":"Feza Boys","feza-girls":"Feza Girls","feza-primary":"Feza Primary"};
const sections:Record<string,string>={settings:"Election settings",positions:"Positions",candidates:"Candidates",voters:"Voters",tokens:"Voting tokens",control:"Election control",results:"Results",audit:"Audit log"};
export default async function AdminSectionPage({params}:{params:Promise<{campus:string;section:string}>}) {
 const {campus,section}=await params;if(!campuses[campus]||!sections[section])notFound();
 const h=await headers();const session=await getAdminSession(new Request("https://feza-vote.internal/admin",{headers:h}));if(!session)redirect("/admin/login");if(session.role!=="super_admin"&&session.electionCampusSlug!==campus)notFound();
 const sql=getDb();const er=await sql`SELECT e.id,e.name,e.status,e.opens_at,e.closes_at,e.registration_opens_at,e.registration_closes_at,e.results_visibility FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1`;const election=er[0];if(!election)return <main style={main}><Link href={`/admin/${campus}`}>← Campus dashboard</Link><h1>{sections[section]}</h1><p>No election exists for this campus yet. Create an election before managing this section.</p></main>;
 let rows:readonly unknown[]=[];
 if(section==="positions")rows=await sql`SELECT p.id,p.title,p.display_order,p.max_selections,p.allow_abstain,(SELECT count(*) FROM candidates c WHERE c.position_id=p.id AND c.status='approved' AND c.withdrawn_at IS NULL) AS approved_candidates FROM positions p WHERE p.election_id=${election.id} ORDER BY p.display_order,p.title`;
 if(section==="candidates")rows=await sql`SELECT id,full_name,student_id,status,slogan,submitted_at FROM candidates WHERE election_id=${election.id} AND withdrawn_at IS NULL ORDER BY submitted_at DESC LIMIT 100`;
 if(section==="voters")rows=await sql`SELECT count(*)::int AS total,count(*) FILTER(WHERE has_voted)::int AS voted,count(*) FILTER(WHERE locked_until>now())::int AS locked FROM voters WHERE election_id=${election.id}`;
 if(section==="results"&&election.status==="published")rows=await sql`SELECT p.title,c.full_name,r.vote_count,r.vote_percentage,r.rank,r.is_winner,r.is_abstain FROM election_results r JOIN positions p ON p.id=r.position_id LEFT JOIN candidates c ON c.id=r.candidate_id WHERE r.election_id=${election.id} ORDER BY p.display_order,r.rank NULLS LAST,r.is_abstain`;
 if(section==="audit")rows=await sql`SELECT event,actor_type,target_type,created_at FROM audit_logs WHERE election_id=${election.id} ORDER BY created_at DESC LIMIT 100`;
 return <main style={main}><div style={{maxWidth:1000,margin:"auto"}}><Link href={`/admin/${campus}`} style={{color:"#ff9a50"}}>← {campuses[campus]} dashboard</Link><p style={eyebrow}>{campuses[campus].toUpperCase()}</p><h1 style={{fontSize:38}}>{sections[section]}</h1><p style={{color:"#9aa8b3"}}>{election.name} · {String(election.status).replace("_"," ")}</p>
 {section==="settings"?<Panel><p>Election: <b>{election.name}</b></p><p>Status: {String(election.status)}</p><p>Opens: {election.opens_at?new Date(election.opens_at).toLocaleString():"Not scheduled"}</p><p>Closes: {election.closes_at?new Date(election.closes_at).toLocaleString():"Not scheduled"}</p><p>Public results visibility: {String(election.results_visibility)}</p><small>Editing controls will be enabled after the settings API is implemented and verified.</small></Panel>:null}
 {section==="tokens"?<TokenAdminPanel campus={campus}/>:null}
 {section==="control"?<><ElectionControlPanel campus={campus} status={String(election.status)} role={session.role}/><RegistrationControlPanel campus={campus} role={session.role} electionStatus={String(election.status)} opensAt={election.registration_opens_at?new Date(election.registration_opens_at).toISOString():null} closesAt={election.registration_closes_at?new Date(election.registration_closes_at).toISOString():null}/></>:null}
 {section==="positions"?<PositionManager campus={campus} initialPositions={rows as {id:string;title:string;display_order:number;max_selections:number;allow_abstain:boolean;approved_candidates:number}[]} electionStatus={String(election.status)}/>:null}
 {section==="candidates"?<CandidateReviewPanel campus={campus} candidates={rows as {id:string;full_name:string;student_id:string;status:string;slogan:string|null;submitted_at:string}[]}/>:null}
 {section==="voters"?<Rows rows={rows} fields={["total","voted","locked"]}/>:null}
 {section==="results"?(election.status==="published"?<Rows rows={rows} fields={["title","full_name","vote_count","vote_percentage","rank","is_winner","is_abstain"]}/>:<Panel>Final results are not public yet. Results appear here after the election is securely closed and published.</Panel>):null}
 {section==="audit"?<Rows rows={rows} fields={["event","actor_type","target_type","created_at"]}/>:null}
 </div></main>;
}
function Panel({children}:{children:React.ReactNode}){return <section style={panel}>{children}</section>}
function Rows({rows,fields}:{rows:readonly unknown[];fields:string[]}){return <section style={panel}>{rows.length===0?<p>No records to display yet.</p>:rows.map((r,i)=>{const record=r as Record<string,unknown>;return <article key={i} style={{padding:"13px 0",borderBottom:"1px solid #ffffff14"}}>{fields.map(f=><p key={f} style={{margin:"5px 0",color:"#cbd5dc",fontSize:14}}><b style={{color:"#ffad70"}}>{f.replaceAll("_"," ")}:</b> {String(record[f]??"—")}</p>)}</article>})}</section>}
const main={minHeight:"100vh",background:"#101820",color:"#f7f8fa",padding:22};
const panel={marginTop:24,padding:22,border:"1px solid #ffffff18",borderRadius:16,background:"#17232d"};
const eyebrow={color:"#ffad70",fontSize:12,fontWeight:800,letterSpacing:".14em",marginTop:40};
