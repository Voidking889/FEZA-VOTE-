"use client";
import {useState} from "react";
type Candidate={id:string;full_name:string;student_id:string;status:string;slogan:string|null;submitted_at:string};
export default function CandidateReviewPanel({campus,candidates}:{campus:string;candidates:Candidate[]}) {
 const [items,setItems]=useState(candidates);const [busy,setBusy]=useState<string|null>(null);const [message,setMessage]=useState("");
 async function review(id:string,status:"approved"|"rejected") {
  const reason=status==="rejected"?window.prompt("Reason for rejection (optional):")??"": "";
  setBusy(id);setMessage("");
  try {const res=await fetch(`/api/admin/${campus}/candidates/review`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({candidateId:id,status,reason})});const data=await res.json();if(!res.ok)throw new Error(data.error??"Could not update candidate.");setItems(old=>old.map(c=>c.id===id?{...c,status}:c));setMessage(data.message??"Candidate updated.");}
  catch(e){setMessage(e instanceof Error?e.message:"Request failed.");}finally{setBusy(null);}
 }
 return <section style={{marginTop:24,padding:22,border:"1px solid #ffffff18",borderRadius:16,background:"#17232d"}}>
 {message&&<p role="status" style={{color:"#ffbd82"}}>{message}</p>}
 {items.length===0?<p>No candidate applications yet.</p>:items.map(c=><article key={c.id} style={{padding:"16px 0",borderBottom:"1px solid #ffffff18"}}>
 <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}><div><strong>{c.full_name}</strong><p style={{margin:"5px 0",color:"#aeb9c2",fontSize:13}}>Student ID: {c.student_id} · {c.status}</p>{c.slogan&&<p style={{color:"#d4dce2"}}>{c.slogan}</p>}</div><span style={{color:c.status==="approved"?"#65e6a5":c.status==="rejected"?"#ff9a9a":"#ffbd82"}}>{c.status.toUpperCase()}</span></div>
 {c.status==="pending"&&<div style={{display:"flex",gap:9,marginTop:12}}><button disabled={!!busy} onClick={()=>review(c.id,"approved")} style={button}>Approve</button><button disabled={!!busy} onClick={()=>review(c.id,"rejected")} style={{...button,borderColor:"#a65b5b",color:"#ffaaaa"}}>Reject</button></div>}
 </article>)}</section>;
}
const button={background:"#ff8b35",border:"1px solid #ff8b35",borderRadius:8,padding:"9px 14px",color:"#101820",fontWeight:800 as const};
