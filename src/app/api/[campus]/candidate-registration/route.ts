import {NextResponse} from "next/server";
import type { TransactionSql } from "postgres";
import {createHash,randomBytes,timingSafeEqual} from "node:crypto";
import {getDb} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const campuses=new Set(["feza-boys","feza-girls","feza-primary"]);
function hashCode(code:string){return createHash("sha256").update(code).digest("hex");}
function validCode(code:unknown):code is string{return typeof code==="string"&&/^[a-f0-9]{64}$/i.test(code);}
function matchesCode(code:string,stored:string|null){if(!stored||!/^[a-f0-9]{64}$/i.test(stored))return false;const a=Buffer.from(hashCode(code),"hex");const b=Buffer.from(stored,"hex");return a.length===b.length&&timingSafeEqual(a,b);}
function fields(body:unknown){if(!body||typeof body!=="object")return null;const d=body as {studentId?:unknown;fullName?:unknown;positionId?:unknown;slogan?:unknown;photoUrl?:unknown;accessCode?:unknown};const studentId=typeof d.studentId==="string"?d.studentId.trim():"";const fullName=typeof d.fullName==="string"?d.fullName.trim().replace(/\s+/g," "):"";const positionId=typeof d.positionId==="string"?d.positionId:"";const slogan=typeof d.slogan==="string"?d.slogan.trim():"";const photoUrl=typeof d.photoUrl==="string"?d.photoUrl.trim():"";if(!/^\d{1,40}$/.test(studentId)||fullName.length<2||fullName.length>120||!/^[0-9a-f-]{36}$/i.test(positionId)||slogan.length>100||(photoUrl&&(!/^https:\/\//i.test(photoUrl)||photoUrl.length>1000)))return null;return {studentId,fullName,positionId,slogan,photoUrl,accessCode:d.accessCode};}
type ElectionRow = {id:string;status:string;registration_opens_at:Date|string|null;registration_closes_at:Date|string|null};
async function currentElection(tx:TransactionSql,campus:string):Promise<ElectionRow|undefined>{const rows=await tx`SELECT e.id,e.status,e.registration_opens_at,e.registration_closes_at FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1 FOR UPDATE`;return rows[0] as ElectionRow | undefined;}
async function registrationAllowed(tx:TransactionSql,e:ElectionRow|undefined){if(!e||(e.status!=="draft"&&e.status!=="scheduled"))return false;const rows=await tx`SELECT (${e.registration_opens_at}::timestamptz IS NULL OR ${e.registration_opens_at}::timestamptz<=now()) AND (${e.registration_closes_at}::timestamptz IS NULL OR ${e.registration_closes_at}::timestamptz>now()) AS allowed`;return !!rows[0]?.allowed;}
export async function POST(request:Request,{params}:{params:Promise<{campus:string}>}){
 const {campus}=await params;if(!campuses.has(campus))return NextResponse.json({error:"Campus not found."},{status:404});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const d=fields(body);if(!d)return NextResponse.json({error:"Enter a numeric Student ID, your full name, a valid position and slogan."},{status:400});
 const sql=getDb();const accessCode=randomBytes(32).toString("hex");
 try{const result=await sql.begin(async tx=>{
  const e=await currentElection(tx,campus);if(!e)return {error:"There is no election for this campus."};if(!await registrationAllowed(tx,e))return {error:"Candidate registration is not currently open."};
  const pos=await tx`SELECT id FROM positions WHERE id=${d.positionId} AND election_id=${e.id} AND regexp_replace(lower(trim(title)), '[^a-z]', '', 'g') IN ('president','vicepresident') LIMIT 1`;if(!pos[0])return {error:"Please select a valid position for your campus election."};
  const existing=await tx`SELECT id FROM candidates WHERE election_id=${e.id} AND student_id=${d.studentId} LIMIT 1`;if(existing[0])return {error:"This Student ID has already submitted an application for this election. Only one application is allowed."};
  await tx`INSERT INTO candidates(election_id,student_id,position_id,full_name,photo_url,slogan,manifesto,status,application_access_hash) VALUES(${e.id},${d.studentId},${d.positionId},${d.fullName},${d.photoUrl||null},${d.slogan||null},NULL,'pending',${hashCode(accessCode)})`;
  return {success:true};
 });if("error" in result)return NextResponse.json({error:result.error},{status:409});
 return NextResponse.json({success:true,accessCode,message:"Your candidate application has been submitted. Save your private access code; you will need it to edit or withdraw your application."},{status:201});
 }catch{return NextResponse.json({error:"We could not submit your application. Please try again."},{status:409});}
}
export async function PUT(request:Request,{params}:{params:Promise<{campus:string}>}){
 const {campus}=await params;if(!campuses.has(campus))return NextResponse.json({error:"Campus not found."},{status:404});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const d=fields(body);if(!d||!validCode(d.accessCode))return NextResponse.json({error:"Enter valid application details and your private access code."},{status:400});
 const sql=getDb();try{const result=await sql.begin(async tx=>{
  const e=await currentElection(tx,campus);if(!e)return {error:"There is no election for this campus."};if(!await registrationAllowed(tx,e))return {error:"Candidate registration is closed. Applications can no longer be edited."};
  const pos=await tx`SELECT id FROM positions WHERE id=${d.positionId} AND election_id=${e.id} AND regexp_replace(lower(trim(title)), '[^a-z]', '', 'g') IN ('president','vicepresident') LIMIT 1`;if(!pos[0])return {error:"Choose a valid position."};
  const found=await tx`SELECT id,application_access_hash,withdrawn_at FROM candidates WHERE election_id=${e.id} AND student_id=${d.studentId} FOR UPDATE`;
  if(!found[0]||found[0].withdrawn_at||!matchesCode(d.accessCode as string,found[0].application_access_hash))return {error:"Application not found or the access code is incorrect."};
  await tx`UPDATE candidates SET full_name=${d.fullName},position_id=${d.positionId},photo_url=COALESCE(${d.photoUrl||null},photo_url),slogan=${d.slogan||null},status='pending',reviewed_by=NULL,reviewed_at=NULL,rejection_reason=NULL,submitted_at=now() WHERE id=${found[0].id}`;return {success:true};
 });if("error" in result)return NextResponse.json({error:result.error},{status:409});return NextResponse.json({success:true,message:"Application updated and returned to pending review."});
 }catch{return NextResponse.json({error:"Could not update your application."},{status:500});}
}
export async function DELETE(request:Request,{params}:{params:Promise<{campus:string}>}){
 const {campus}=await params;if(!campuses.has(campus))return NextResponse.json({error:"Campus not found."},{status:404});
 let body:unknown;try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 if(!body||typeof body!=="object")return NextResponse.json({error:"Invalid request."},{status:400});const d=body as {studentId?:unknown;accessCode?:unknown};const studentId=typeof d.studentId==="string"?d.studentId.trim():"";
 if(!/^\d{1,40}$/.test(studentId)||!validCode(d.accessCode))return NextResponse.json({error:"Enter your numeric Student ID and private application access code."},{status:400});
 const sql=getDb();try{const result=await sql.begin(async tx=>{
  const e=await currentElection(tx,campus);if(!e)return {error:"There is no election for this campus."};if(!await registrationAllowed(tx,e))return {error:"Candidate registration is closed. Applications can no longer be withdrawn."};
  const found=await tx`SELECT id,application_access_hash,withdrawn_at FROM candidates WHERE election_id=${e.id} AND student_id=${studentId} FOR UPDATE`;
  if(!found[0]||found[0].withdrawn_at||!matchesCode(d.accessCode as string,found[0].application_access_hash))return {error:"Application not found or the access code is incorrect."};
  await tx`UPDATE candidates SET status='rejected',withdrawn_at=now(),reviewed_by=NULL,reviewed_at=NULL,rejection_reason='Withdrawn by applicant' WHERE id=${found[0].id}`;return {success:true};
 });if("error" in result)return NextResponse.json({error:result.error},{status:409});return NextResponse.json({success:true,message:"Your application has been withdrawn. This Student ID cannot submit another application for this election."});
 }catch{return NextResponse.json({error:"Could not withdraw your application."},{status:500});}
}
