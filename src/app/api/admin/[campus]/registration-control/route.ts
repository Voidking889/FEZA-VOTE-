import {NextResponse} from "next/server";
import {getAdminSession,writeAdminAudit} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";
export const dynamic="force-dynamic";

export async function POST(request:Request,{params}:{params:Promise<{campus:string}>}){
 const {campus}=await params;
 const session=await getAdminSession(request);
 if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 if(session.role!=="super_admin"&&session.electionCampusSlug!==campus)return NextResponse.json({error:"You cannot manage another campus."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const action=(body as {action?:unknown})?.action;
 if(action!=="open"&&action!=="close")return NextResponse.json({error:"Choose open or close registration."},{status:400});
 const sql=getDb();
 const rows=await sql`SELECT e.id,e.status,e.registration_opens_at,e.registration_closes_at FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1`;
 const election=rows[0];if(!election)return NextResponse.json({error:"No election exists for this campus."},{status:404});
 if(election.status==="published"||election.status==="cancelled"||(action==="open"&&election.status==="open"))return NextResponse.json({error:"Registration cannot be opened for a published, cancelled or already-open election. Close registration before opening voting."},{status:409});
 if(session.role!=="super_admin"){
  const created=await sql`INSERT INTO election_registration_requests(election_id,requested_by,action) VALUES(${election.id},${session.id},${action}) ON CONFLICT (election_id) WHERE status='pending' DO NOTHING RETURNING id`;
  if(!created[0])return NextResponse.json({success:true,requestPending:true,message:`A request to ${action} candidate registration is already pending.`});
  await writeAdminAudit(session.id,election.id,`candidate_registration_${action}_requested:${campus}`,request);
  return NextResponse.json({success:true,requestPending:true,message:`Permission to ${action} candidate registration requested. Registration has not changed yet.`},{status:202});
 }
 if(action==="open"){
  await sql`UPDATE elections SET registration_opens_at=now(),registration_closes_at=NULL,updated_at=now() WHERE id=${election.id}`;
 }else{
  await sql`UPDATE elections SET registration_opens_at=LEAST(COALESCE(registration_opens_at,now()-interval '1 second'),now()-interval '1 second'),registration_closes_at=now(),updated_at=now() WHERE id=${election.id}`;
 }
 await writeAdminAudit(session.id,election.id,`candidate_registration_${action}d:${campus}`,request);
 return NextResponse.json({success:true,registrationOpen:action==="open",message:action==="open"?"Candidate registration is now open.":"Candidate registration is now closed."});
}
