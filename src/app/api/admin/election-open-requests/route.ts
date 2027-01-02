import {NextResponse} from "next/server";
import {getAdminSession} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const session=await getAdminSession(request);
 if(!session||session.role!=="super_admin")return NextResponse.json({error:"Super Admin access required."},{status:403});
 const sql=getDb();
 const rows=await sql`SELECT r.id,r.created_at AS "createdAt",a.full_name AS "requestedBy",a.email,c.name AS "campusName",e.name AS "electionName",e.status AS "electionStatus" FROM election_open_requests r JOIN admin_users a ON a.id=r.requested_by JOIN elections e ON e.id=r.election_id JOIN campuses c ON c.id=e.campus_id WHERE r.status='pending' ORDER BY r.created_at ASC`;
 return NextResponse.json({requests:rows});
}
export async function PATCH(request:Request){
 const session=await getAdminSession(request);
 if(!session||session.role!=="super_admin")return NextResponse.json({error:"Super Admin access required."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const data=body as {requestId?:unknown;decision?:unknown};
 if(typeof data.requestId!=="string"||! /^[0-9a-f-]{36}$/i.test(data.requestId)||!(data.decision==="approve"||data.decision==="reject"))return NextResponse.json({error:"Choose a valid request and decision."},{status:400});
 const requestId=data.requestId;const sql=getDb();
 try{
  const result=await sql.begin(async tx=>{
   const found=await tx`SELECT r.id,r.election_id,e.status FROM election_open_requests r JOIN elections e ON e.id=r.election_id WHERE r.id=${requestId} AND r.status='pending' FOR UPDATE OF r,e`;
   if(!found[0])return {kind:"missing"} as const;
   if(data.decision==="approve"){
    if(found[0].status!=="draft"&&found[0].status!=="scheduled")return {kind:"inactive"} as const;
    const registration=await tx`SELECT (registration_opens_at IS NOT NULL AND registration_opens_at<=now() AND (registration_closes_at IS NULL OR registration_closes_at>now())) AS is_open FROM elections WHERE id=${found[0].election_id}`;
    if(registration[0]?.is_open)return {kind:"registration_open"} as const;
    const campus=await tx`SELECT campus_id FROM elections WHERE id=${found[0].election_id}`;
    const other=await tx`SELECT id FROM elections WHERE campus_id=${campus[0].campus_id} AND status='open' AND id<>${found[0].election_id} LIMIT 1`;
    if(other[0])return {kind:"other_open"} as const;
    const counts=await tx`SELECT (SELECT count(*) FROM positions WHERE election_id=${found[0].election_id})::int AS positions,(SELECT count(*) FROM voters WHERE election_id=${found[0].election_id})::int AS voters,(SELECT count(*) FROM candidates WHERE election_id=${found[0].election_id} AND status='approved' AND withdrawn_at IS NULL)::int AS candidates,(SELECT count(*) FROM positions p WHERE p.election_id=${found[0].election_id} AND NOT EXISTS (SELECT 1 FROM candidates c WHERE c.position_id=p.id AND c.status='approved' AND c.withdrawn_at IS NULL))::int AS positions_without_candidates`;
    if(!Number(counts[0]?.positions)||!Number(counts[0]?.voters)||!Number(counts[0]?.candidates)||Number(counts[0]?.positions_without_candidates)>0)return {kind:"not_ready"} as const;
    await tx`UPDATE elections SET status='open',opens_at=COALESCE(opens_at,now()),updated_at=now() WHERE id=${found[0].election_id}`;
   }
   await tx`UPDATE election_open_requests SET status=${data.decision==="approve"?"approved":"rejected"},reviewed_by=${session.id},reviewed_at=now() WHERE id=${requestId}`;
   await tx`INSERT INTO audit_logs(admin_id,election_id,actor_type,event,target_type,target_id,metadata) VALUES(${session.id},${found[0].election_id},'admin',${"election_open_request_"+data.decision},'election_open_request',${requestId},'{}'::jsonb)`;
   return {kind:"updated"} as const;
  });
  if(result.kind==="missing")return NextResponse.json({error:"This request is no longer pending."},{status:404});
  if(result.kind==="inactive")return NextResponse.json({error:"This election is no longer in a state that can be opened."},{status:409});
  if(result.kind==="registration_open")return NextResponse.json({error:"Close candidate registration before opening voting."},{status:409});
  if(result.kind==="other_open")return NextResponse.json({error:"Another election is already open for this campus."},{status:409});
  if(result.kind==="not_ready")return NextResponse.json({error:"The election needs at least one eligible voter and at least one approved candidate for every position before it can open."},{status:409});
  return NextResponse.json({success:true,message:data.decision==="approve"?"Request approved. Voting is now open.":"Request rejected. Voting remains closed."});
 }catch{return NextResponse.json({error:"Could not process the election opening request."},{status:500})}
}
