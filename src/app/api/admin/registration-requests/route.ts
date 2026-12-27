import {NextResponse} from "next/server";
import {getAdminSession} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";
export const dynamic="force-dynamic";

export async function GET(request:Request){
 const session=await getAdminSession(request);
 if(!session||session.role!=="super_admin")return NextResponse.json({error:"Super Admin access required."},{status:403});
 const sql=getDb();
 const rows=await sql`SELECT r.id,r.action,r.request_note AS "requestNote",r.created_at AS "createdAt",a.full_name AS "requestedBy",a.email,c.name AS "campusName",e.name AS "electionName" FROM election_registration_requests r JOIN admin_users a ON a.id=r.requested_by JOIN elections e ON e.id=r.election_id JOIN campuses c ON c.id=e.campus_id WHERE r.status='pending' ORDER BY r.created_at ASC`;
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
   const found=await tx`SELECT r.id,r.election_id,r.action,e.status AS election_status FROM election_registration_requests r JOIN elections e ON e.id=r.election_id WHERE r.id=${requestId} AND r.status='pending' FOR UPDATE OF r,e`;
   if(!found[0])return {kind:"missing"} as const;
   if(found[0].election_status==="published"||found[0].election_status==="cancelled"||(data.decision==="approve"&&found[0].action==="open"&&found[0].election_status==="open"))return {kind:"inactive"} as const;
   if(data.decision==="approve"){
    if(found[0].action==="open")await tx`UPDATE elections SET registration_opens_at=now(),registration_closes_at=NULL,updated_at=now() WHERE id=${found[0].election_id}`;
    else await tx`UPDATE elections SET registration_opens_at=LEAST(COALESCE(registration_opens_at,now()-interval '1 second'),now()-interval '1 second'),registration_closes_at=now(),updated_at=now() WHERE id=${found[0].election_id}`;
   }
   await tx`UPDATE election_registration_requests SET status=${data.decision==="approve"?"approved":"rejected"},reviewed_by=${session.id},reviewed_at=now() WHERE id=${requestId}`;
   await tx`INSERT INTO audit_logs(admin_id,election_id,actor_type,event,target_type,target_id,metadata) VALUES(${session.id},${found[0].election_id},'admin',${"candidate_registration_"+found[0].action+"_request_"+data.decision},'election_registration_request',${requestId},'{}'::jsonb)`;
   return {kind:"updated",action:found[0].action} as const;
  });
  if(result.kind==="missing")return NextResponse.json({error:"This request is no longer pending."},{status:404});
  if(result.kind==="inactive")return NextResponse.json({error:"This election is no longer active. No changes were made."},{status:409});
  return NextResponse.json({success:true,message:data.decision==="approve"?`Request approved. Candidate registration is now ${result.action==="open"?"open":"closed"}.`:"Request rejected. Candidate registration was not changed."});
 }catch{return NextResponse.json({error:"Could not process the registration request."},{status:500})}
}
