import {NextResponse} from "next/server";
import {getAdminSession,writeAdminAudit} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";
export const dynamic="force-dynamic";
export async function POST(request:Request,{params}:{params:Promise<{campus:string}>}) {
 const {campus}=await params;const session=await getAdminSession(request);
 if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 if(session.role!=="super_admin"&&session.electionCampusSlug!==campus)return NextResponse.json({error:"You cannot control another campus election."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const action=(body as {action?:unknown})?.action;if(action!=="open"&&action!=="close")return NextResponse.json({error:"Invalid election action."},{status:400});
 const sql=getDb();
 const rows=await sql`SELECT e.id,e.status FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1`;
 const election=rows[0];if(!election)return NextResponse.json({error:"No election exists for this campus."},{status:404});
 if(action==="open"){
  if(election.status!=="draft"&&election.status!=="scheduled")return NextResponse.json({error:"Only a draft or scheduled election can be opened."},{status:409});
  const registration=await sql`SELECT (registration_opens_at IS NOT NULL AND registration_opens_at<=now() AND (registration_closes_at IS NULL OR registration_closes_at>now())) AS is_open FROM elections WHERE id=${election.id}`;
  if(registration[0]?.is_open)return NextResponse.json({error:"Close candidate registration before opening voting. Registration and voting are separate stages."},{status:409});
  const other=await sql`SELECT 1 FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} AND e.status='open' AND e.id<>${election.id} LIMIT 1`;
  if(other[0])return NextResponse.json({error:"Another election is already open for this campus."},{status:409});
  const counts=await sql`SELECT (SELECT count(*) FROM positions WHERE election_id=${election.id})::int AS positions,(SELECT count(*) FROM voters WHERE election_id=${election.id})::int AS voters,(SELECT count(*) FROM candidates WHERE election_id=${election.id} AND status='approved' AND withdrawn_at IS NULL)::int AS candidates,(SELECT count(*) FROM positions p WHERE p.election_id=${election.id} AND NOT EXISTS (SELECT 1 FROM candidates c WHERE c.position_id=p.id AND c.status='approved' AND c.withdrawn_at IS NULL))::int AS positions_without_candidates`;
  if(!Number(counts[0]?.positions)||!Number(counts[0]?.voters)||!Number(counts[0]?.candidates)||Number(counts[0]?.positions_without_candidates)>0)return NextResponse.json({error:"Before opening, add at least one eligible voter and approve at least one candidate for every position."},{status:409});
  if(session.role!=="super_admin"){
   const created=await sql`INSERT INTO election_open_requests(election_id,requested_by) VALUES(${election.id},${session.id}) ON CONFLICT (election_id) WHERE status='pending' DO NOTHING RETURNING id`;
   if(!created[0])return NextResponse.json({success:true,status:election.status,requestPending:true,message:"An election opening request is already pending."});
   await writeAdminAudit(session.id,election.id,`election_open_requested:${campus}`,request);
   return NextResponse.json({success:true,status:election.status,requestPending:true,message:"Permission to open the election requested. Voting remains closed until Super Admin approves."},{status:202});
  }
  await sql`UPDATE elections SET status='open',opens_at=COALESCE(opens_at,now()),updated_at=now() WHERE id=${election.id}`;
 } else {
  if(session.role!=="super_admin"){
   if(election.status!=="open")return NextResponse.json({error:"You can request closure only while your campus election is open."},{status:409});
   const noteValue=(body as {note?:unknown})?.note;
   const note=typeof noteValue==="string"?noteValue.trim().slice(0,500):null;
   const created=await sql`INSERT INTO election_close_requests(election_id,requested_by,request_note) VALUES(${election.id},${session.id},${note||null}) ON CONFLICT (election_id) WHERE status='pending' DO NOTHING RETURNING id`;
   if(!created[0])return NextResponse.json({success:true,status:"open",requestPending:true,message:"A closure permission request is already pending. The election remains open until Super Admin decides."});
   await writeAdminAudit(session.id,election.id,`election_close_requested:${campus}`,request);
   return NextResponse.json({success:true,status:"open",requestPending:true,message:"Closure permission requested. The election remains open until Super Admin approves."},{status:202});
  }
  if(election.status!=="open"&&election.status!=="closed")return NextResponse.json({error:"Only an open or closed election can be published."},{status:409});
  await sql`SELECT close_and_publish_election(${election.id}::uuid)`;
 }
 await writeAdminAudit(session.id,election.id,`election_${action}:${campus}`,request);
 return NextResponse.json({success:true,status:action==="open"?"open":"published",message:action==="open"?"Voting is now open for this campus.":"Election closed and final results published."});
}
