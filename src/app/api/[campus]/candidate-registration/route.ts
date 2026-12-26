import {NextResponse} from "next/server";
import {getDb} from "@/lib/db";

export const runtime="nodejs";
export const dynamic="force-dynamic";

const campuses:Record<string,string>={"feza-boys":"Feza Boys","feza-girls":"Feza Girls","feza-primary":"Feza Primary"};

export async function POST(request:Request,{params}:{params:Promise<{campus:string}>}) {
 const {campus}=await params;
 if(!campuses[campus])return NextResponse.json({error:"Campus not found."},{status:404});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const data=body as {studentId?:unknown;positionId?:unknown;slogan?:unknown;manifesto?:unknown;photoUrl?:unknown};
 const studentId=typeof data.studentId==="string"?data.studentId.trim().toUpperCase():"";
 const positionId=typeof data.positionId==="string"?data.positionId:"";
 const slogan=typeof data.slogan==="string"?data.slogan.trim():"";
 const manifesto=typeof data.manifesto==="string"?data.manifesto.trim():"";
 const photoUrl=typeof data.photoUrl==="string"?data.photoUrl.trim():"";
 if(!/^[A-Z0-9/-]{3,40}$/.test(studentId)||!/^[0-9a-f-]{36}$/i.test(positionId)||slogan.length>100||manifesto.length<30||manifesto.length>3000|| (photoUrl && (!/^https:\/\//i.test(photoUrl)||photoUrl.length>1000))) {
  return NextResponse.json({error:"Check your Student ID, position, slogan and manifesto. Manifesto must be 30–3,000 characters."},{status:400});
 }
 const sql=getDb();
 try {
  const result=await sql.begin(async tx=>{
   const elections=await tx`SELECT e.id,e.status,e.registration_opens_at,e.registration_closes_at FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1 FOR UPDATE`;
   const election=elections[0];if(!election)return {error:"There is no election for this campus."};
   if(election.status!=="draft"&&election.status!=="scheduled")return {error:"Candidate registration is closed for this election."};
   const window=await tx`SELECT ( ${election.registration_opens_at}::timestamptz IS NULL OR ${election.registration_opens_at}::timestamptz <= now()) AND ( ${election.registration_closes_at}::timestamptz IS NULL OR ${election.registration_closes_at}::timestamptz > now()) AS allowed`;
   if(!window[0]?.allowed)return {error:"Candidate registration is not currently open."};
   const voter=await tx`SELECT full_name FROM voters WHERE election_id=${election.id} AND upper(student_id)=${studentId} LIMIT 1`;
   if(!voter[0])return {error:"Your Student ID is not on this campus election's eligible voter list. Contact your campus administrator."};
   const position=await tx`SELECT id FROM positions WHERE id=${positionId} AND election_id=${election.id} LIMIT 1`;
   if(!position[0])return {error:"Please select a valid position for your campus election."};
   const existing=await tx`SELECT id FROM candidates WHERE election_id=${election.id} AND student_id=(SELECT student_id FROM voters WHERE election_id=${election.id} AND upper(student_id)=${studentId} LIMIT 1) LIMIT 1`;
   if(existing[0])return {error:"You have already submitted a candidate application for this election."};
   await tx`INSERT INTO candidates (election_id,student_id,position_id,full_name,photo_url,slogan,manifesto,status) SELECT ${election.id},v.student_id,${positionId},v.full_name,${photoUrl||null},${slogan||null},${manifesto},'pending' FROM voters v WHERE v.election_id=${election.id} AND upper(v.student_id)=${studentId}`;
   return {success:true,name:voter[0].full_name};
  });
  if("error" in result)return NextResponse.json({error:result.error},{status:409});
  return NextResponse.json({success:true,message:"Your candidate application has been submitted. It will appear publicly only after campus administrator approval."},{status:201});
 } catch {
  return NextResponse.json({error:"We could not submit your application. You may already have applied. Please try again."},{status:409});
 }
}
