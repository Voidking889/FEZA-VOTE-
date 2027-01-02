"use client";

import { useState } from "react";

type Candidate = { id: string; full_name: string; photo_url: string | null; slogan: string | null };
type BallotPosition = { id: string; title: string; candidates: Candidate[] };

const suffixes: Record<string, string> = {
  "feza-boys": "febo",
  "feza-girls": "fegi",
  "feza-primary": "fepri",
};

export default function CampusTokenEntry({ campus }: { campus: string }) {
  const suffix = suffixes[campus];
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [positions, setPositions] = useState<BallotPosition[]>([]);
  const [selections, setSelections] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [ballotOpen, setBallotOpen] = useState(false);
  const [finished, setFinished] = useState(false);

  function updateToken(value: string) {
    const code = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
    setToken(code ? `${code}.${suffix}` : "");
    setMessage("");
    setFinished(false);
  }

  async function validateToken() {
    setBusy(true);
    setMessage("");
    setFinished(false);
    try {
      const response = await fetch(`/api/${campus}/tokens/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      if (!response.ok || !data.valid) {
        setMessage("Invalid or used token");
        return;
      }
      const available = (data.positions ?? []) as BallotPosition[];
      if (!available.length || available.some((position) => !position.candidates?.length)) {
        setMessage("Voting cannot begin until every position has at least one approved candidate.");
        return;
      }
      setPositions(available);
      setSelections({});
      setBallotOpen(true);
    } catch {
      setMessage("Unable to connect. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitBallot() {
    if (positions.some((position) => !selections[position.id])) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch(`/api/${campus}/ballots`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          token,
          selections: positions.map((position) => ({
            positionId: position.id,
            candidateId: selections[position.id],
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        setBallotOpen(false);
        setMessage(data.error === "INVALID_OR_USED_TOKEN" ? "Invalid or used token" : (data.error ?? "Your vote could not be submitted. Please ask an election official for assistance."));
        return;
      }
      setBallotOpen(false);
      setToken("");
      setSelections({});
      setFinished(true);
      setMessage("Thank you for voting. Your ballot has been submitted successfully.");
    } catch {
      setMessage("Connection interrupted. Please try again; your token will only be consumed if the ballot was successfully recorded.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <section id="voting-access" style={{
        marginTop: 24, padding: "clamp(22px,5vw,34px)", borderRadius: 22,
        border: "1px solid rgba(255,154,80,.42)",
        background: "linear-gradient(135deg,rgba(255,122,26,.16),rgba(23,35,45,.98) 58%,rgba(15,25,34,.98))",
        boxShadow: "0 22px 70px rgba(0,0,0,.28)", position: "relative", overflow: "hidden",
      }}>
        <div aria-hidden="true" style={{ position: "absolute", width: 180, height: 180, borderRadius: "50%", background: "rgba(255,122,26,.13)", filter: "blur(45px)", right: -50, top: -70 }} />
        <div style={{ position: "relative" }}>
          <span style={{ display: "inline-flex", padding: "7px 11px", borderRadius: 99, background: "rgba(32,199,122,.13)", color: "#78e7ad", fontSize: 11, fontWeight: 900, letterSpacing: ".12em" }}>SECURE VOTER CHECK-IN</span>
          <h2 style={{ fontSize: "clamp(25px,5vw,34px)", letterSpacing: "-.04em", margin: "16px 0 8px" }}>Enter your voting token</h2>
          <p style={{ color: "#b5c1ca", lineHeight: 1.65, marginTop: 0 }}>Enter the unique token issued for this campus. Each token can submit one ballot.</p>
          <label htmlFor="campus-voting-token" style={{ display: "block", color: "#e8edf1", fontSize: 13, fontWeight: 800, margin: "22px 0 9px" }}>YOUR TOKEN ID</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
            <input id="campus-voting-token" value={token} onChange={(event) => updateToken(event.target.value.split(".")[0] ?? "")}
              placeholder={`XXXX.${suffix}`} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={9}
              style={{ flex: "1 1 210px", minWidth: 0, padding: "16px 17px", borderRadius: 12, border: "1px solid rgba(255,255,255,.24)", outline: "none", background: "#0c151d", color: "#fff", fontSize: 20, fontWeight: 900, letterSpacing: ".12em", fontFamily: "monospace" }} />
            <button type="button" onClick={validateToken} disabled={busy || token.length !== 9}
              style={{ flex: "1 1 150px", border: 0, borderRadius: 12, padding: "15px 20px", background: busy || token.length !== 9 ? "#65717a" : "linear-gradient(135deg,#ff9a50,#f36c12)", color: "#111820", fontWeight: 950, fontSize: 14, cursor: busy || token.length !== 9 ? "not-allowed" : "pointer" }}>
              {busy ? "Checking…" : "Validate →"}
            </button>
          </div>
          <p style={{ color: "#9aa8b3", fontSize: 12, marginBottom: 0, marginTop: 10 }}>Required format: <strong style={{ color: "#ffbd91", fontFamily: "monospace" }}>XXXX.{suffix}</strong></p>
          {message ? <p role="status" aria-live="polite" style={{ marginTop: 18, padding: 13, borderRadius: 10, background: finished ? "rgba(32,199,122,.12)" : "rgba(255,255,255,.06)", border: `1px solid ${finished ? "rgba(32,199,122,.4)" : "rgba(255,255,255,.12)"}`, color: finished ? "#8be9b6" : "#ffcfaa", fontWeight: 700 }}>{message}</p> : null}
        </div>
      </section>

      {ballotOpen ? <div role="dialog" aria-modal="true" aria-labelledby="ballot-title" style={{position:"fixed",inset:0,zIndex:1000,display:"grid",placeItems:"center",padding:16,background:"rgba(3,8,13,.78)",backdropFilter:"blur(14px)"}}>
        <div style={{width:"min(760px,100%)",maxHeight:"90vh",overflowY:"auto",border:"1px solid rgba(255,255,255,.24)",borderRadius:28,background:"linear-gradient(145deg,rgba(255,255,255,.17),rgba(20,32,43,.94) 42%,rgba(10,18,27,.97))",boxShadow:"0 30px 100px rgba(0,0,0,.6),inset 0 1px rgba(255,255,255,.2)",backdropFilter:"blur(28px)",padding:"clamp(20px,4vw,32px)"}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"start",gap:12}}>
            <div><p style={{color:"#ffad70",fontSize:11,fontWeight:900,letterSpacing:".16em",margin:"0 0 8px"}}>OFFICIAL BALLOT</p><h2 id="ballot-title" style={{fontSize:30,letterSpacing:"-.04em",margin:"0 0 8px"}}>Choose your leaders</h2><p style={{color:"#b5c1ca",margin:0}}>Select exactly one candidate for each position.</p></div>
            <button type="button" onClick={()=>setBallotOpen(false)} aria-label="Close ballot" style={{background:"rgba(255,255,255,.1)",border:"1px solid #ffffff24",color:"#fff",borderRadius:12,width:40,height:40,fontSize:22,cursor:"pointer"}}>×</button>
          </div>
          {positions.map((position,index)=><section key={position.id} style={{marginTop:24,paddingTop:20,borderTop:"1px solid rgba(255,255,255,.13)"}}>
            <h3 style={{margin:"0 0 14px",fontSize:19}}>{index+1}. {position.title}</h3>
            <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(190px,1fr))",gap:12}}>
              {position.candidates.map(candidate=><button key={candidate.id} type="button" onClick={()=>setSelections(current=>({...current,[position.id]:candidate.id}))} aria-pressed={selections[position.id]===candidate.id} style={{textAlign:"left",padding:12,borderRadius:17,border:selections[position.id]===candidate.id?"2px solid #ff9a50":"1px solid rgba(255,255,255,.17)",background:selections[position.id]===candidate.id?"rgba(255,139,53,.17)":"rgba(255,255,255,.055)",color:"#fff",cursor:"pointer",boxShadow:selections[position.id]===candidate.id?"0 0 24px rgba(255,139,53,.14)":"none"}}>
                {candidate.photo_url?<img src={candidate.photo_url} alt="" style={{width:"100%",height:150,objectFit:"cover",borderRadius:11,marginBottom:10}}/>:<div style={{height:90,borderRadius:11,marginBottom:10,display:"grid",placeItems:"center",background:"rgba(255,255,255,.08)",fontSize:30,fontWeight:900}}>{candidate.full_name.slice(0,1)}</div>}
                <strong style={{display:"block",fontSize:16}}>{candidate.full_name}</strong>
                {candidate.slogan?<span style={{display:"block",fontSize:12,color:"#b5c1ca",marginTop:5}}>{candidate.slogan}</span>:null}
                <span style={{display:"block",marginTop:10,color:selections[position.id]===candidate.id?"#ffbd91":"#9aa8b3",fontSize:12,fontWeight:900}}>{selections[position.id]===candidate.id?"✓ SELECTED":"TAP TO SELECT"}</span>
              </button>)}
            </div>
          </section>)}
          <button type="button" onClick={submitBallot} disabled={busy||positions.some(position=>!selections[position.id])} style={{width:"100%",marginTop:26,padding:16,border:0,borderRadius:14,background:busy||positions.some(position=>!selections[position.id])?"#58636c":"linear-gradient(135deg,#ff9a50,#f36c12)",color:"#111820",fontWeight:950,fontSize:15,cursor:busy?"wait":"pointer"}}>{busy?"Submitting ballot…":"Confirm and submit vote"}</button>
          <p style={{color:"#9aa8b3",fontSize:12,textAlign:"center",marginBottom:0}}>Your token is used only after your ballot is successfully recorded.</p>
        </div>
      </div>:null}
    </>
  );
}
