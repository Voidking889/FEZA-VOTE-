"use client";
import {useState} from "react";
export default function ElectionControlPanel({campus,status,role}:{campus:string;status:string;role:"super_admin"|"election_admin"}) {
 const [current,setCurrent]=useState(status);const [busy,setBusy]=useState(false);const [message,setMessage]=useState("");const [pendingAction,setPendingAction]=useState<"open"|"close"|null>(null);
 async function act(action:"open"|"close") {
  const warning=action==="close"?(role==="super_admin"?"Closing will publish final results and cannot be undone. Continue?":"Send a closure permission request to Super Admin? Voting will remain open until approval."):(role==="super_admin"?"Open voting for this campus now?":"Request Super Admin permission to open voting?");
  if(!window.confirm(warning))return;
  setBusy(true);setMessage("");
  try{const res=await fetch(`/api/admin/${campus}/election-control`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({action})});const data=await res.json();if(!res.ok)throw new Error(data.error??"Action failed.");setCurrent(data.status);setMessage(data.message);if(data.requestPending)setPendingAction(action);}
  catch(e){setMessage(e instanceof Error?e.message:"Request failed.");}finally{setBusy(false);}
 }
 return <section style={{marginTop:24,padding:22,border:"1px solid #ffffff18",borderRadius:16,background:"#17232d"}}>
 <h2>Current status: {current.replaceAll("_"," ")}</h2>
 <p style={{color:"#aeb9c2"}}>Opening voting enables ballots. Closing securely calculates and publishes final results.</p>
 {message&&<p role="status" style={{color:"#ffbd82"}}>{message}</p>}
 <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
 {(current==="draft"||current==="scheduled")&&!pendingAction?<button disabled={busy} onClick={()=>act("open")} style={button}>{role==="super_admin"?"Open election":"Request permission to open election"}</button>:null}
 {current==="open"&&!pendingAction?<button disabled={busy} onClick={()=>act("close")} style={{...button,background:role==="super_admin"?"#b94b4b":"#d17b27",borderColor:role==="super_admin"?"#b94b4b":"#d17b27",color:"white"}}>{role==="super_admin"?"Close & publish results":"Request permission to close"}</button>:null}{pendingAction?<strong style={{color:"#ffbd70"}}>Request to {pendingAction} the election is pending Super Admin approval.</strong>:null}
 {current==="closed"&&role==="super_admin"?<button disabled={busy} onClick={()=>act("close")} style={button}>Publish final results</button>:null}
 {current==="published"&&<strong style={{color:"#65e6a5"}}>Results published</strong>}
 {current==="cancelled"&&<strong style={{color:"#ffaaaa"}}>This election was cancelled.</strong>}
 </div></section>;
}
const button={background:"#ff8b35",border:"1px solid #ff8b35",borderRadius:8,padding:"10px 15px",color:"#101820",fontWeight:800 as const};
