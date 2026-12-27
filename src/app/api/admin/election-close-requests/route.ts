import {NextResponse} from "next/server";
import {getAdminSession} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";
export const dynamic="force-dynamic";
export async function GET(request:Request){
 const session=await getAdminSession(request);
 if(!session||session.role!=="super_admin")return NextResponse.json({error:"Super Admin access required."},{status:403});
 const sql=getDb();
 const rows=await sql`SELECT r.id,r.election_id AS "electionId",r.request_note AS "requestNote",r.created_at AS "createdAt",a.full_name AS "requestedBy",a.email,c.name AS "campusName",e.name AS "electionName",e.status AS "electionStatus" FROM election_close_requests r JOIN admin_users a ON a.id=r.requested_by JOIN elections e ON e.id=r.election_id JOIN campuses c ON c.id=e.campus_id WHERE r.status='pending' ORDER BY r.created_at ASC`;
 return NextResponse.json({requests:rows});
}
export async function PATCH(request:Request){
 const session=await getAdminSession(request);
 if(!session||session.role!=="super_admin")return NextResponse.json({error:"Super Admin access required."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const data=body as {requestId?:unknown;decision?:unknown};
 if(typeof data.requestId!=="string"||!["approve","reject"].includes(String(data.decision)))return NextResponse.json({error:"Choose a valid request and decision."},{status:400});
 const requestId=data.requestId as string;
 const sql=getDb();
 try{
  const result=await sql.begin(async tx=>{
   const found=await tx`SELECT r.id,r.election_id,e.status AS election_status FROM election_close_requests r JOIN elections e ON e.id=r.election_id WHERE r.id=${requestId} AND r.status='pending' FOR UPDATE OF r`;
   if(!found[0])return {kind:"missing"} as const;
   if(data.decision==="approve"){
    if(found[0].election_status!=="open")return {kind:"not_open"} as const;
    await tx`SELECT close_and_publish_election(${found[0].election_id}::uuid)`;
   }
   await tx`UPDATE election_close_requests SET status=${data.decision==="approve"?"approved":"rejected"},reviewed_by=${session.id},reviewed_at=now() WHERE id=${requestId}`;
   await tx`INSERT INTO audit_logs(admin_id,election_id,actor_type,event,target_type,target_id,metadata) VALUES(${session.id},${found[0].election_id},'admin',${data.decision==="approve"?"election_close_request_approved":"election_close_request_rejected"},'election_close_request',${requestId},'{}'::jsonb)`;
   return {kind:"updated"} as const;
  });
  if(result.kind==="missing")return NextResponse.json({error:"This request is no longer pending."},{status:404});
  if(result.kind==="not_open")return NextResponse.json({error:"The election is no longer open. No changes were made."},{status:409});
  return NextResponse.json({success:true,message:data.decision==="approve"?"Request approved. The election is now closed and results are published.":"Request rejected."});
 }catch{return NextResponse.json({error:"Could not process the close request."},{status:500})}
}
