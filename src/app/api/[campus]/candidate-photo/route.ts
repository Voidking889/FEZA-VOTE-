import {put} from "@vercel/blob";
import {NextResponse} from "next/server";
import {randomUUID} from "node:crypto";
import {getDb} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const campuses=new Set(["feza-boys","feza-girls","feza-primary"]);
const types:Record<string,string>={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"};
export async function POST(request:Request,{params}:{params:Promise<{campus:string}>}){
 const {campus}=await params;
 if(!campuses.has(campus))return NextResponse.json({error:"Campus not found."},{status:404});
 let form:FormData;
 try{form=await request.formData();}catch{return NextResponse.json({error:"Invalid upload."},{status:400});}
 const file=form.get("file");const rawStudentId=form.get("studentId");
 if(!(file instanceof File)||typeof rawStudentId!=="string")return NextResponse.json({error:"Choose a photo and enter your Student ID."},{status:400});
 const studentId=rawStudentId.trim().toUpperCase();
 if(!/^[A-Z0-9/-]{3,40}$/.test(studentId))return NextResponse.json({error:"Enter a valid Student ID."},{status:400});
 const extension=types[file.type];
 if(!extension)return NextResponse.json({error:"Only JPG, PNG and WebP photos are allowed."},{status:415});
 if(file.size===0||file.size>4*1024*1024)return NextResponse.json({error:"Photo must be smaller than 4 MB."},{status:413});
 try{
  const sql=getDb();
  const rows=await sql`SELECT e.id FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} AND e.status IN ('draft','scheduled') AND (e.registration_opens_at IS NULL OR e.registration_opens_at<=now()) AND (e.registration_closes_at IS NULL OR e.registration_closes_at>now()) ORDER BY e.created_at DESC LIMIT 1`;
  if(!rows[0])return NextResponse.json({error:"Candidate registration is not currently open."},{status:409});
  const voter=await sql`SELECT 1 FROM voters WHERE election_id=${rows[0].id} AND upper(student_id)=${studentId} LIMIT 1`;
  if(!voter[0])return NextResponse.json({error:"Your Student ID is not on this election's eligible voter list."},{status:403});
  const blob=await put(`candidate-photos/${campus}/${rows[0].id}/${randomUUID()}.${extension}`,file,{access:"public",addRandomSuffix:true,contentType:file.type});
  return NextResponse.json({url:blob.url});
 }catch{return NextResponse.json({error:"Photo upload failed. Please try again."},{status:500});}
}
