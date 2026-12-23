"use client";

import { useEffect, useState } from "react";

type Summary = {
  electionExists: boolean;
  total: number;
  used: number;
  available: number;
  capacity: number;
  canGenerate: boolean;
};

export default function TokenAdminPanel({ campus }: { campus: string }) {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [tokens, setTokens] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    const response = await fetch(`/api/admin/${campus}/tokens`, { cache: "no-store" });
    const data = await response.json();
    if (response.ok) setSummary(data as Summary);
    else setMessage(data.error ?? "Could not load token information.");
  }

  useEffect(() => {
    void refresh();
  }, [campus]);

  async function generate() {
    setBusy(true);
    setMessage("");
    setTokens([]);
    try {
      const response = await fetch(`/api/admin/${campus}/tokens/generate`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) {
        setMessage(data.error ?? "Token generation failed.");
      } else {
        setTokens(data.tokens as string[]);
        setMessage(data.message as string);
        await refresh();
      }
    } catch {
      setMessage("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  function downloadTokens() {
    const csv = ["Token", ...tokens].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${campus}-voting-tokens.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section style={{ marginTop: 24, padding: 22, border: "1px solid #ffffff20", borderRadius: 16, background: "#17232d" }}>
      <p style={{ color: "#ffad70", fontSize: 12, fontWeight: 900, letterSpacing: ".13em" }}>CAMPUS TOKEN INVENTORY</p>
      {summary ? (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(110px,1fr))", gap: 10 }}>
            {[
              ["Issued", summary.total],
              ["Available", summary.available],
              ["Used", summary.used],
              ["Capacity", summary.capacity],
            ].map(([label, value]) => (
              <div key={String(label)} style={{ padding: 14, borderRadius: 12, background: "#101820", border: "1px solid #ffffff12" }}>
                <span style={{ display: "block", color: "#9aa8b3", fontSize: 12 }}>{label}</span>
                <strong style={{ display: "block", fontSize: 25, marginTop: 5 }}>{value}</strong>
              </div>
            ))}
          </div>
          <p style={{ color: "#aeb9c2", lineHeight: 1.6 }}>
            {summary.electionExists
              ? "Campus administrators can monitor this inventory. Only the super admin can generate tokens."
              : "Create an election for this campus before generating tokens."}
          </p>
          {summary.canGenerate ? (
            <button type="button" disabled={busy || !summary.electionExists || summary.total >= summary.capacity} onClick={generate}
              style={{ border: 0, borderRadius: 10, padding: "12px 17px", background: busy ? "#7c8790" : "#ff7a1a", color: "#111820", fontWeight: 900, cursor: busy ? "wait" : "pointer" }}>
              {busy ? "Generating…" : summary.total === 0 ? "Generate 600 campus tokens" : `Generate remaining ${summary.capacity - summary.total} tokens`}
            </button>
          ) : null}
        </>
      ) : <p style={{ color: "#aeb9c2" }}>Loading token inventory…</p>}
      {message ? <p role="status" style={{ color: "#b9e8ce", marginTop: 14 }}>{message}</p> : null}
      {tokens.length > 0 ? (
        <div style={{ marginTop: 16 }}>
          <p style={{ color: "#ffcfaa", fontWeight: 800 }}>New tokens — save this list now</p>
          <button type="button" onClick={downloadTokens} style={{ border: "1px solid #ffffff35", borderRadius: 9, padding: "9px 13px", background: "transparent", color: "#f7f8fa", fontWeight: 800 }}>Download CSV</button>
          <textarea readOnly value={tokens.join("\n")} rows={10} aria-label="Newly generated voting tokens"
            style={{ display: "block", width: "100%", marginTop: 12, padding: 12, borderRadius: 10, background: "#0d151c", color: "#eaf0f4", border: "1px solid #ffffff24", fontFamily: "monospace" }} />
          <p style={{ color: "#9aa8b3", fontSize: 12 }}>Raw tokens are not stored in readable form and cannot be displayed again after leaving this page. Keep the downloaded file secure.</p>
        </div>
      ) : null}
    </section>
  );
}
