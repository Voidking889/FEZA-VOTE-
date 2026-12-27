import {NextRequest,NextResponse} from "next/server";
import {getAdminSession} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";
export const runtime="nodejs";
export const dynamic="force-dynamic";
const allowed=["feza-boys","feza-girls","feza-primary"] as const;
export async function POST(request:NextRequest){
 const session=await getAdminSession(request);
 if(!session||session.role!=="super_admin")return NextResponse.json({error:"Super Admin access required."},{status:403});
 let body:{campus?:unknown;name?:unknown;resultsVisibility?:unknown};
 try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
 const campus=typeof body.campus==="string"?body.campus:"";
 const name=typeof body.name==="string"?body.name.trim().replace(/\s+/g," "):"";
 const visibilityOptions=["hidden","turnout_only","live","after_close"] as const;
 const visibility=visibilityOptions.find(option=>option===body.resultsVisibility);
 if(!allowed.includes(campus as typeof allowed[number])||name.length<3||name.length>120||!visibility)
  return NextResponse.json({error:"Enter an election name, campus and valid results visibility."},{status:400});
 const sql=getDb();
 try{
  const result=await sql.begin(async tx=>{
   const cs=await tx`SELECT id,name FROM campuses WHERE slug=${campus} FOR UPDATE`;
   if(!cs[0])return {kind:"missing"} as const;
   const existing=await tx`SELECT id,status FROM elections WHERE campus_id=${cs[0].id} AND status IN ('draft','scheduled','open') LIMIT 1`;
   if(existing[0])return {kind:"exists",status:existing[0].status} as const;
   const rows=await tx`INSERT INTO elections(campus_id,name,status,results_visibility) VALUES(${cs[0].id},${name},'draft',${visibility}) RETURNING id,name,status`;
   await tx`UPDATE admin_users SET election_id=${rows[0].id} WHERE campus_id=${cs[0].id} AND role='election_admin'`;
   await tx`INSERT INTO audit_logs(admin_id,election_id,actor_type,event,target_type,target_id,metadata) VALUES(${session.id},${rows[0].id},'admin','election_created','election',${rows[0].id},${JSON.stringify({campus,name})}::jsonb)`;
   return {kind:"created",election:rows[0],campusName:cs[0].name} as const;
  });
  if(result.kind==="missing")return NextResponse.json({error:"Campus not found."},{status:404});
  if(result.kind==="exists")return NextResponse.json({error:`This campus already has an election in ${result.status} status. Finish or cancel it before creating another.`},{status:409});
  return NextResponse.json({created:true,election:result.election,campusName:result.campusName,message:"Election created. Campus management pages are now available."},{status:201});
 }catch{return NextResponse.json({error:"Could not create the election. Please try again."},{status:500})}
}
