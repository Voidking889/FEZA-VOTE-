import {NextResponse} from "next/server";
import {getAdminSession,writeAdminAudit,type AdminSession} from "@/lib/admin-auth";
import {getDb} from "@/lib/db";

export const dynamic="force-dynamic";

const campuses=["feza-boys","feza-girls","feza-primary"];

async function authorize(request:Request,campus:string):Promise<{session:AdminSession|null;error:NextResponse|null}> {
  if(!campuses.includes(campus))return {session:null,error:NextResponse.json({error:"Unknown campus."},{status:404})};
  const session=await getAdminSession(request);
  if(!session)return {session:null,error:NextResponse.json({error:"Sign in required."},{status:401})};
  if(session.role!=="super_admin"&&session.electionCampusSlug!==campus)
    return {session:null,error:NextResponse.json({error:"You cannot manage another campus."},{status:403})};
  return {session,error:null};
}

export async function POST(request:Request,{params}:{params:Promise<{campus:string}>}) {
  const {campus}=await params;
  const auth=await authorize(request,campus);
  if(auth.error)return auth.error;
  let body:unknown;
  try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
  const data=body as {title?:unknown;maxSelections?:unknown;allowAbstain?:unknown};
  const title=typeof data.title==="string"?data.title.trim().replace(/\\s+/g," "):"";
  const maxSelections=Number(data.maxSelections??1);
  const allowAbstain=data.allowAbstain===true;
  if(title.length<2||title.length>80||!Number.isInteger(maxSelections)||maxSelections<1||maxSelections>5||typeof data.allowAbstain!=="boolean")
    return NextResponse.json({error:"Enter a position title and valid ballot settings."},{status:400});
  const sql=getDb();
  try {
    const result=await sql.begin(async tx=>{
      const elections=await tx`SELECT e.id,e.status FROM elections e JOIN campuses c ON c.id=e.campus_id WHERE c.slug=${campus} ORDER BY e.created_at DESC LIMIT 1 FOR UPDATE OF e`;
      const election=elections[0];
      if(!election)return {kind:"missing"} as const;
      if(!["draft","scheduled"].includes(String(election.status)))return {kind:"locked"} as const;
      const duplicate=await tx`SELECT id FROM positions WHERE election_id=${election.id} AND lower(title)=lower(${title}) LIMIT 1`;
      if(duplicate[0])return {kind:"duplicate"} as const;
      const orderRows=await tx`SELECT COALESCE(MAX(display_order),0)+1 AS next_order FROM positions WHERE election_id=${election.id}`;
      const rows=await tx`INSERT INTO positions(election_id,title,display_order,max_selections,allow_abstain) VALUES(${election.id},${title},${orderRows[0].next_order},${maxSelections},${allowAbstain}) RETURNING id,title,display_order,max_selections,allow_abstain`;
      return {kind:"created",electionId:String(election.id),position:rows[0]} as const;
    });
    if(result.kind==="missing")return NextResponse.json({error:"Create an election for this campus first."},{status:404});
    if(result.kind==="locked")return NextResponse.json({error:"Positions cannot be changed after the election enters voting or publication."},{status:409});
    if(result.kind==="duplicate")return NextResponse.json({error:"A position with that title already exists."},{status:409});
    await writeAdminAudit(auth.session!.id,result.electionId,`position_created:${String(result.position.id)}`,request);
    return NextResponse.json({success:true,position:result.position},{status:201});
  }catch{return NextResponse.json({error:"Could not create the position. Please try again."},{status:500})}
}

export async function DELETE(request:Request,{params}:{params:Promise<{campus:string}>}) {
  const {campus}=await params;
  const auth=await authorize(request,campus);
  if(auth.error)return auth.error;
  let body:unknown;
  try{body=await request.json()}catch{return NextResponse.json({error:"Invalid request."},{status:400})}
  const id=(body as {positionId?:unknown})?.positionId;
  if(typeof id!=="string"||! /^[0-9a-f-]{36}$/i.test(id))
    return NextResponse.json({error:"Choose a valid position."},{status:400});
  const sql=getDb();
  const found=await sql`SELECT p.id,p.election_id,e.status FROM positions p JOIN elections e ON e.id=p.election_id JOIN campuses c ON c.id=e.campus_id WHERE p.id=${id} AND c.slug=${campus} LIMIT 1`;
  if(!found[0])return NextResponse.json({error:"Position not found in this campus."},{status:404});
  if(!["draft","scheduled"].includes(String(found[0].status)))return NextResponse.json({error:"Positions cannot be removed after voting begins."},{status:409});
  const candidates=await sql`SELECT 1 FROM candidates WHERE position_id=${id} LIMIT 1`;
  if(candidates[0])return NextResponse.json({error:"This position has candidate applications. Remove or reassign those applications first."},{status:409});
  const removed=await sql`DELETE FROM positions WHERE id=${id} AND election_id=${found[0].election_id} RETURNING id`;
  if(!removed[0])return NextResponse.json({error:"Position could not be removed. Refresh and try again."},{status:409});
  await writeAdminAudit(auth.session!.id,String(found[0].election_id),`position_deleted:${id}`,request);
  return NextResponse.json({success:true,message:"Position removed."});
}
