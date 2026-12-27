"use client";
import {useState} from "react";

type Position={id:string;title:string;display_order:number;max_selections:number;allow_abstain:boolean;approved_candidates:number};
export default function PositionManager({campus,initialPositions,electionStatus}:{campus:string;initialPositions:Position[];electionStatus:string}) {
 const [items,setItems]=useState(initialPositions);
 const [title,setTitle]=useState("");
 const [maxSelections,setMaxSelections]=useState("1");
 const [allowAbstain,setAllowAbstain]=useState(true);
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 const editable=["draft","scheduled"].includes(electionStatus);
 async function addPosition(event:React.FormEvent<HTMLFormElement>) {
  event.preventDefault();setBusy(true);setMessage("");
  try {
   const response=await fetch(`/api/admin/${campus}/positions`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({title,maxSelections:Number(maxSelections),allowAbstain})});
   const data=await response.json();if(!response.ok)throw new Error(data.error??"Could not add position.");
   setItems(old=>[...old,data.position]);setTitle("");setMaxSelections("1");setAllowAbstain(true);setMessage("Position added successfully.");
  } catch(error){setMessage(error instanceof Error?error.message:"Request failed.");} finally{setBusy(false);}
 }
 async function removePosition(id:string) {
  if(!window.confirm("Remove this position? This cannot be undone."))return;
  setBusy(true);setMessage("");
  try {
   const response=await fetch(`/api/admin/${campus}/positions`,{method:"DELETE",headers:{"Content-Type":"application/json"},body:JSON.stringify({positionId:id})});
   const data=await response.json();if(!response.ok)throw new Error(data.error??"Could not remove position.");
   setItems(old=>old.filter(position=>position.id!==id));setMessage(data.message??"Position removed.");
  } catch(error){setMessage(error instanceof Error?error.message:"Request failed.");} finally{setBusy(false);}
 }
 return <section style={panel}>
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}>
   <div><h2 style={{margin:"0 0 5px",fontSize:20}}>Election positions</h2><p style={{margin:0,color:"#9aa8b3",fontSize:13}}>Create the offices that will appear on the student ballot.</p></div>
   <span style={{color:"#ffbd82",fontSize:13,fontWeight:800}}>{items.length} position{items.length===1?"":"s"}</span>
  </div>
  {message&&<p role="status" style={{color:"#ffbd82",marginTop:16}}>{message}</p>}
  {items.length===0?<div style={{margin:"18px 0",padding:18,border:"1px dashed #ffffff30",borderRadius:12,color:"#aeb9c2"}}><strong style={{color:"#f7f8fa"}}>No positions created yet</strong><p style={{marginBottom:0}}>Add the first office below. For example, President or Vice President.</p></div>:<div style={{marginTop:16}}>{items.map(position=><article key={position.id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:14,padding:"15px 0",borderBottom:"1px solid #ffffff18",flexWrap:"wrap"}}><div><strong>{position.display_order}. {position.title}</strong><p style={{margin:"5px 0 0",fontSize:13,color:"#9aa8b3"}}>Maximum selections: {position.max_selections} · Abstention: {position.allow_abstain?"Allowed":"Not allowed"} · Approved candidates: {position.approved_candidates}</p></div>{editable&&<button type="button" disabled={busy||position.approved_candidates>0} onClick={()=>removePosition(position.id)} style={removeButton}>{position.approved_candidates>0?"Has candidates":"Remove"}</button>}</article>)}</div>}
  {editable?<form onSubmit={addPosition} style={{marginTop:24,paddingTop:20,borderTop:"1px solid #ffffff18",display:"grid",gap:12}}>
   <h3 style={{margin:0,fontSize:17}}>Add a position</h3>
   <label style={label}>Position title<input required minLength={2} maxLength={80} value={title} onChange={event=>setTitle(event.target.value)} placeholder="e.g. President" style={input}/></label>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:12}}>
    <label style={label}>Maximum candidate selections<select value={maxSelections} onChange={event=>setMaxSelections(event.target.value)} style={input}><option value="1">1 candidate</option><option value="2">2 candidates</option><option value="3">3 candidates</option><option value="4">4 candidates</option><option value="5">5 candidates</option></select></label>
    <label style={{...label,display:"flex",alignItems:"center",gap:9,paddingTop:24}}><input type="checkbox" checked={allowAbstain} onChange={event=>setAllowAbstain(event.target.checked)}/> Allow students to abstain</label>
   </div>
   <div><button type="submit" disabled={busy||!title.trim()} style={addButton}>{busy?"Saving…":"＋ Add position"}</button></div>
  </form>:<p style={{marginTop:18,color:"#9aa8b3",fontSize:13}}>This election is no longer in draft or scheduled status, so its positions are locked.</p>}
 </section>;
}
const panel={marginTop:24,padding:22,border:"1px solid #ffffff18",borderRadius:16,background:"#17232d"};
const label={display:"grid",gap:7,color:"#cbd5dc",fontSize:13,fontWeight:700 as const};
const input={width:"100%",boxSizing:"border-box" as const,background:"#101820",color:"#f7f8fa",border:"1px solid #ffffff30",borderRadius:9,padding:"11px 12px",font:"inherit"};
const addButton={background:"#ff8b35",border:"1px solid #ff8b35",borderRadius:9,padding:"11px 16px",color:"#101820",fontWeight:900 as const,cursor:"pointer"};
const removeButton={background:"transparent",border:"1px solid #a65b5b",borderRadius:8,padding:"8px 12px",color:"#ffaaaa",fontWeight:700 as const,cursor:"pointer"};
