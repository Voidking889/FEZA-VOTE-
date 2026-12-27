import Link from "next/link";
import {notFound} from "next/navigation";
import {getDb} from "@/lib/db";
import CandidateRegistrationForm from "./candidate-registration-form";
export const dynamic="force-dynamic";
const campuses:Record<string,string>={"feza-boys":"Feza Boys","feza-girls":"Feza Girls","feza-primary":"Feza Primary"};
export default async function CandidateRegistrationPage({params}:{params:Promise<{campus:string}>}) {
 const {campus}=await params;const campusName=campuses[campus];if(!campusName)notFound();
 const sql=getDb();
 const rows=await sql`SELECT e.id,e.name,e.status,e.registration_opens_at,e.registration_closes_at FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1`;
 const election=rows[0];
 const now=Date.now();
 const opens=election?.registration_opens_at?new Date(election.registration_opens_at).getTime():null;
 const closes=election?.registration_closes_at?new Date(election.registration_closes_at).getTime():null;
 const registrationOpen=!!election&&(election.status==="draft"||election.status==="scheduled")&&(opens===null||opens<=now)&&(closes===null||closes>now);
 const positions=registrationOpen?await sql`SELECT id,title,description FROM positions WHERE election_id=${election.id} AND regexp_replace(lower(trim(title)), '[^a-z]', '', 'g') IN ('president','vicepresident') ORDER BY CASE lower(trim(title)) WHEN 'president' THEN 1 ELSE 2 END`:[ ];
 return <main style={{minHeight:"100vh",background:"#101820",color:"#f7f8fa",padding:22}}><div style={{maxWidth:760,margin:"auto"}}>{registrationOpen?<CandidateRegistrationForm campus={campus} campusName={campusName} electionName={election.name} positions={positions as {id:string;title:string;description:string|null}[]}/>:<section style={{marginTop:40,padding:28,border:"1px solid #ffffff20",borderRadius:20,background:"#17232d"}}><Link href={`/${campus}`} style={{color:"#ff9a50",fontWeight:800}}>← {campusName} portal</Link><h1 style={{fontSize:32}}>Candidate registration unavailable</h1><p style={{color:"#aeb9c2",lineHeight:1.7}}>{!election?"There is no election configured for this campus yet.":election.status==="open"||election.status==="closed"||election.status==="published"?"Candidate registration has closed for this election.":"The candidate registration window is not currently open."} Please contact your campus administrator for the registration dates.</p></section>}</div></main>;
}
