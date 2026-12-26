import {NextResponse} from "next/server";
import {getAdminSession,writeAdminAudit} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";
export const dynamic="force-dynamic";
export async function POST(request:Request,{params}:{params:Promise<{campus:string}>}) {
 const {campus}=await params;
 const session=await getAdminSession(request);
 if(!session)return NextResponse.json({error:"Sign in required."},{status:401});
 if(session.role!=="super_admin"&&session.electionCampusSlug!==campus)return NextResponse.json({error:"You cannot manage another campus."},{status:403});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const data=body as {candidateId?:unknown;status?:unknown;reason?:unknown};
 if(typeof data.candidateId!=="string"||! /^[0-9a-f-]{36}$/i.test(data.candidateId)||!(data.status==="approved"||data.status==="rejected"))return NextResponse.json({error:"Choose a valid candidate and review decision."},{status:400});
 const reason=typeof data.reason==="string"?data.reason.trim().slice(0,500):"";
 const sql=getDb();
 const found=await sql`SELECT c.id,c.election_id,c.status FROM candidates c JOIN elections e ON e.id=c.election_id JOIN campuses cp ON cp.id=e.campus_id WHERE c.id=${data.candidateId} AND cp.slug=${campus} LIMIT 1`;
 if(!found[0])return NextResponse.json({error:"Candidate not found in this campus."},{status:404});
 if(found[0].status!=="pending")return NextResponse.json({error:"This application has already been reviewed."},{status:409});
 const updated=await sql`UPDATE candidates SET status=${data.status},reviewed_by=${session.id},reviewed_at=now(),rejection_reason=${data.status==="rejected"?reason:null} WHERE id=${data.candidateId} AND election_id=${found[0].election_id} AND status='pending' RETURNING id`;
 if(!updated[0])return NextResponse.json({error:"The application changed. Refresh and try again."},{status:409});
 await writeAdminAudit(session.id,found[0].election_id,`candidate_${data.status}:${data.candidateId}`,request);
 return NextResponse.json({success:true,message:`Candidate ${data.status} successfully.`});
}
