import {NextResponse} from "next/server";
import {createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {getDb} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const campuses:Record<string,string>={"feza-boys":"Feza Boys","feza-girls":"Feza Girls","feza-primary":"Feza Primary"};
function hashCode(code:string){return createHash("sha256").update(code).digest("hex");}
function validCode(code:unknown):code is string{return typeof code==="string"&&/^[a-f0-9]{64}$/i.test(code);}
function matchesCode(code:string,stored:string|null){if(!stored||!/^[a-f0-9]{64}$/i.test(stored))return false;const a=Buffer.from(hashCode(code),"hex");const b=Buffer.from(stored,"hex");return a.length===b.length&&timingSafeEqual(a,b);}
function fields(body:unknown){if(!body||typeof body!=="object")return null;const data=body as {studentId?:unknown;positionId?:unknown;slogan?:unknown;manifesto?:unknown;photoUrl?:unknown;accessCode?:unknown};const studentId=typeof data.studentId==="string"?data.studentId.trim().toUpperCase():"";const positionId=typeof data.positionId==="string"?data.positionId:"";const slogan=typeof data.slogan==="string"?data.slogan.trim():"";const manifesto=typeof data.manifesto==="string"?data.manifesto.trim():"";const photoUrl=typeof data.photoUrl==="string"?data.photoUrl.trim():"";if(!/^[A-Z0-9/-]{3,40}$/.test(studentId)||!/^[0-9a-f-]{36}$/i.test(positionId)||slogan.length>100||manifesto.length<30||manifesto.length>3000||(photoUrl&&(!/^https:\/\//i.test(photoUrl)||photoUrl.length>1000)))return null;return {studentId,positionId,slogan,manifesto,photoUrl,accessCode:data.accessCode};}

export async function POST(request:Request,{params}:{params:Promise<{campus:string}>}){
 const {campus}=await params;if(!campuses[campus])return NextResponse.json({error:"Campus not found."},{status:404});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const data=fields(body);if(!data)return NextResponse.json({error:"Check your Student ID, position, slogan and manifesto. Manifesto must be 30–3,000 characters."},{status:400});
 const sql=getDb();const accessCode=randomBytes(32).toString("hex");const previousAccessCode=data.accessCode;
 try{
  const result=await sql.begin(async tx=>{
   const elections=await tx`SELECT e.id,e.status,e.registration_opens_at,e.registration_closes_at FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1 FOR UPDATE`;
   const election=elections[0];if(!election)return {error:"There is no election for this campus."};
   if((election.status!=="draft"&&election.status!=="scheduled")||!(await tx`SELECT (${election.registration_opens_at}::timestamptz IS NULL OR ${election.registration_opens_at}::timestamptz<=now()) AND (${election.registration_closes_at}::timestamptz IS NULL OR ${election.registration_closes_at}::timestamptz>now()) AS allowed`)[0]?.allowed)return {error:"Candidate registration is not currently open."};
   const voter=await tx`SELECT student_id,full_name FROM voters WHERE election_id=${election.id} AND upper(student_id)=${data.studentId} LIMIT 1`;
   if(!voter[0])return {error:"Your Student ID is not on this campus election's eligible voter list. Contact your campus administrator."};
   const position=await tx`SELECT id FROM positions WHERE id=${data.positionId} AND election_id=${election.id} AND lower(trim(title)) IN ('president','vice president') LIMIT 1`;
   if(!position[0])return {error:"Please select a valid position for your campus election."};
   const existing=await tx`SELECT id,application_access_hash,withdrawn_at FROM candidates WHERE election_id=${election.id} AND student_id=${voter[0].student_id} FOR UPDATE`;
   if(existing[0]){
    if(!existing[0].withdrawn_at)return {error:"You already have an active application for this election. Use your application access code to edit or withdraw it."};
    if(!validCode(previousAccessCode)||!matchesCode(previousAccessCode,existing[0].application_access_hash))return {error:"Enter the private application access code from your previous application to submit again."};
    await tx`UPDATE candidates SET position_id=${data.positionId},photo_url=COALESCE(${data.photoUrl||null},photo_url),slogan=${data.slogan||null},manifesto=${data.manifesto},status='pending',withdrawn_at=NULL,reviewed_by=NULL,reviewed_at=NULL,rejection_reason=NULL,application_access_hash=${hashCode(accessCode)},submitted_at=now() WHERE id=${existing[0].id}`;
    return {success:true,accessCode,resubmitted:true};
   }
   await tx`INSERT INTO candidates(election_id,student_id,position_id,full_name,photo_url,slogan,manifesto,status,application_access_hash) VALUES(${election.id},${voter[0].student_id},${data.positionId},${voter[0].full_name},${data.photoUrl||null},${data.slogan||null},${data.manifesto},'pending',${hashCode(accessCode)})`;
   return {success:true,accessCode,resubmitted:false};
  });
  if("error" in result)return NextResponse.json({error:result.error},{status:409});
  return NextResponse.json({success:true,accessCode:result.accessCode,resubmitted:result.resubmitted,message:result.resubmitted?"Your application has been submitted again for review. Save your private access code.":"Your candidate application has been submitted. Save your private access code; you will need it to edit or withdraw your application."},{status:201});
 }catch{return NextResponse.json({error:"We could not submit your application. Please try again."},{status:409});}
}

export async function PUT(request:Request,{params}:{params:Promise<{campus:string}>}){
 const {campus}=await params;if(!campuses[campus])return NextResponse.json({error:"Campus not found."},{status:404});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const data=fields(body);if(!data)return NextResponse.json({error:"Enter valid application details and your private access code."},{status:400});const accessCode=data.accessCode;if(!validCode(accessCode))return NextResponse.json({error:"Enter valid application details and your private access code."},{status:400});
 const sql=getDb();
 try{
  const result=await sql.begin(async tx=>{
   const elections=await tx`SELECT e.id,e.status,e.registration_opens_at,e.registration_closes_at FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1 FOR UPDATE`;
   const election=elections[0];if(!election||!((await tx`SELECT (${election.registration_opens_at}::timestamptz IS NULL OR ${election.registration_opens_at}<=now()) AND (${election.registration_closes_at}::timestamptz IS NULL OR ${election.registration_closes_at}>now()) AS allowed`)[0]?.allowed && (election.status==="draft"||election.status==="scheduled")))return {error:"Candidate registration is closed. Applications can no longer be edited."};
   const position=await tx`SELECT id FROM positions WHERE id=${data.positionId} AND election_id=${election.id} AND lower(trim(title)) IN ('president','vice president') LIMIT 1`;if(!position[0])return {error:"Choose a valid position."};
   const found=await tx`SELECT id,application_access_hash,withdrawn_at FROM candidates WHERE election_id=${election.id} AND student_id=(SELECT student_id FROM voters WHERE election_id=${election.id} AND upper(student_id)=${data.studentId} LIMIT 1) FOR UPDATE`;
   if(!found[0]||found[0].withdrawn_at||!matchesCode(accessCode,found[0].application_access_hash))return {error:"Application not found or the access code is incorrect."};
   await tx`UPDATE candidates SET position_id=${data.positionId},photo_url=COALESCE(${data.photoUrl||null},photo_url),slogan=${data.slogan||null},manifesto=${data.manifesto},status='pending',reviewed_by=NULL,reviewed_at=NULL,rejection_reason=NULL,submitted_at=now() WHERE id=${found[0].id}`;
   return {success:true};
  });
  if("error" in result)return NextResponse.json({error:result.error},{status:409});
  return NextResponse.json({success:true,message:"Application updated and returned to pending review."});
 }catch{return NextResponse.json({error:"Could not update your application."},{status:500});}
}

export async function DELETE(request:Request,{params}:{params:Promise<{campus:string}>}){
 const {campus}=await params;if(!campuses[campus])return NextResponse.json({error:"Campus not found."},{status:404});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 if(!body||typeof body!=="object")return NextResponse.json({error:"Invalid request."},{status:400});const data=body as {studentId?:unknown;accessCode?:unknown};const studentId=typeof data.studentId==="string"?data.studentId.trim().toUpperCase():"";
 const accessCode=data.accessCode;if(!/^[A-Z0-9/-]{3,40}$/.test(studentId)||!validCode(accessCode))return NextResponse.json({error:"Enter your Student ID and private application access code."},{status:400});
 const sql=getDb();
 try{
  const result=await sql.begin(async tx=>{
   const elections=await tx`SELECT e.id,e.status,e.registration_opens_at,e.registration_closes_at FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1 FOR UPDATE`;
   const election=elections[0];if(!election||!((await tx`SELECT (${election.registration_opens_at}::timestamptz IS NULL OR ${election.registration_opens_at}<=now()) AND (${election.registration_closes_at}::timestamptz IS NULL OR ${election.registration_closes_at}>now()) AS allowed`)[0]?.allowed && (election.status==="draft"||election.status==="scheduled")))return {error:"Candidate registration is closed. Applications can no longer be withdrawn."};
   const found=await tx`SELECT c.id,c.application_access_hash,c.withdrawn_at FROM candidates c JOIN voters v ON v.election_id=c.election_id AND v.student_id=c.student_id WHERE c.election_id=${election.id} AND upper(v.student_id)=${studentId} FOR UPDATE OF c`;
   if(!found[0]||found[0].withdrawn_at||!matchesCode(accessCode,found[0].application_access_hash))return {error:"Application not found or the access code is incorrect."};
   await tx`UPDATE candidates SET status='rejected',withdrawn_at=now(),reviewed_by=NULL,reviewed_at=NULL,rejection_reason='Withdrawn by applicant' WHERE id=${found[0].id}`;
   return {success:true};
  });
  if("error" in result)return NextResponse.json({error:result.error},{status:409});
  return NextResponse.json({success:true,message:"Your application has been withdrawn. You may submit a new application before registration closes using the same private access code."});
 }catch{return NextResponse.json({error:"Could not withdraw your application."},{status:500});}
}
