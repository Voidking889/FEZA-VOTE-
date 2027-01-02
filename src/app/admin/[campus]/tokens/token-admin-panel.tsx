"use client";

import { useEffect, useState } from "react";

type TokenRecord = { id: string; token: string | null; used: boolean; generatedAt: string; usedAt: string | null };
type Summary = {
  electionExists: boolean;
  total: number;
  used: number;
  available: number;
  capacity: number;
  canGenerate: boolean;
  tokens?: TokenRecord[];
};

export default function TokenAdminPanel({ campus }: { campus: string }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [newTokens, setNewTokens] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch(`/api/admin/${campus}/tokens`, { cache: "no-store" });
    const data = await response.json();
    if (response.ok) setSummary(data as Summary);
    else setMessage(data.error ?? "Could not load token information.");
  }

  useEffect(() => { void refresh(); }, [campus]);

  async function generate() {
    setBusy(true); setMessage(""); setNewTokens([]);
    try {
      const response = await fetch(`/api/admin/${campus}/tokens/generate`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) setMessage(data.error ?? "Token generation failed.");
      else { setNewTokens(data.tokens as string[]); setMessage(data.message as string); await refresh(); }
    } catch { setMessage("Network error. Please try again."); }
    finally { setBusy(false); }
  }

  function downloadTokens() {
    const csv = ["Token", ...newTokens].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url;
    anchor.download = `${campus}-voting-tokens.csv`; anchor.click(); URL.revokeObjectURL(url);
  }

  return (
    <section style={{ marginTop: 24, padding: 22, border: "1px solid #ffffff20", borderRadius: 16, background: "#17232d" }}>
      <p style={{ color: "#ffad70", fontSize: 12, fontWeight: 900, letterSpacing: ".13em" }}>CAMPUS TOKEN INVENTORY</p>
      {summary ? <>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))", gap: 10 }}>
          {[[ "Issued", summary.total ],[ "Available", summary.available ],[ "Used", summary.used ],[ "Capacity", summary.capacity ]].map(([label,value]) =>
            <div key={String(label)} style={{ padding: 14, borderRadius: 12, background: "#101820", border: "1px solid #ffffff12" }}>
              <span style={{ display: "block", color: "#9aa8b3", fontSize: 12 }}>{label}</span>
              <strong style={{ display: "block", fontSize: 25, marginTop: 5 }}>{value}</strong>
            </div>)}
        </div>
        <p style={{ color: "#aeb9c2", lineHeight: 1.6 }}>
          {summary.canGenerate ? "Super-admin access: view the full token list and each token's usage status." : "Campus administrators can monitor token totals. Only the super admin can view token values or generate tokens."}
        </p>
        {summary.canGenerate && summary.tokens ? <div style={{ marginTop: 20 }}>
          <h3 style={{ marginBottom: 10 }}>All campus tokens ({summary.tokens.length})</h3>
          <div style={{ display: "grid", gap: 8 }}>
            {summary.tokens.map((token) => <div key={token.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "11px 13px", borderRadius: 10, background: "#101820", border: "1px solid #ffffff16" }}>
              <code style={{ color: "#f1f5f8", fontSize: 14, overflowWrap: "anywhere" }}>{token.token ?? "Unavailable — generated before token visibility was enabled"}</code>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 7, color: token.used ? "#ff7777" : "#61e6a1", fontWeight: 900, fontSize: 12, whiteSpace: "nowrap" }}>
                <span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: "50%", background: token.used ? "#ef4444" : "#22c55e" }} />
                {token.used ? "USED" : "UNUSED"}
              </span>
            </div>)}
          </div>
          <p style={{ color: "#9aa8b3", fontSize: 12, marginTop: 12 }}>Green = unused · Red = used. Tokens generated before this update remain hashed and cannot be revealed.</p>
        </div> : null}
        {summary.canGenerate ? <button type="button" disabled={busy || !summary.electionExists || summary.total >= summary.capacity} onClick={generate}
          style={{ marginTop: 18, border: 0, borderRadius: 10, padding: "12px 17px", background: busy ? "#7c8790" : "#ff7a1a", color: "#111820", fontWeight: 900, cursor: busy ? "wait" : "pointer" }}>
          {busy ? "Generating…" : summary.total === 0 ? "Generate 600 campus tokens" : `Generate remaining ${summary.capacity - summary.total} tokens`}
        </button> : null}
      </> : <p style={{ color: "#aeb9c2" }}>Loading token inventory…</p>}
      {message ? <p role="status" style={{ color: "#b9e8ce", marginTop: 14 }}>{message}</p> : null}
      {newTokens.length > 0 ? <div style={{ marginTop: 16 }}>
        <p style={{ color: "#ffcfaa", fontWeight: 800 }}>Newly generated tokens</p>
        <button type="button" onClick={downloadTokens} style={{ border: "1px solid #ffffff35", borderRadius: 9, padding: "9px 13px", background: "transparent", color: "#f7f8fa", fontWeight: 800 }}>Download CSV</button>
        <textarea readOnly value={newTokens.join("\n")} rows={8} aria-label="Newly generated voting tokens"
          style={{ display: "block", width: "100%", marginTop: 12, padding: 12, borderRadius: 10, background: "#0d151c", color: "#eaf0f4", border: "1px solid #ffffff24", fontFamily: "monospace" }} />
      </div> : null}
    </section>
  );
}
