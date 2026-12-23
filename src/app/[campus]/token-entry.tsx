"use client";

import { useState } from "react";

const suffixes: Record<string, string> = {
  "feza-boys": "febo",
  "feza-girls": "fegi",
  "feza-primary": "fepri",
};

export default function CampusTokenEntry({ campus }: { campus: string }) {
  const suffix = suffixes[campus];
  const [token, setToken] = useState("");
  const [message, setMessage] = useState("");
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);

  function updateToken(value: string) {
    const code = value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
    setToken(code ? `${code}.${suffix}` : "");
    setValid(false);
    setMessage("");
  }

  async function validateToken() {
    setBusy(true);
    setValid(false);
    setMessage("");
    try {
      const response = await fetch(`/api/${campus}/tokens/validate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      setValid(Boolean(response.ok && data.valid));
      setMessage(data.message ?? (response.ok ? "Token verified." : "Token validation failed."));
    } catch {
      setMessage("Unable to connect. Please check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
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
        <p style={{ color: "#b5c1ca", lineHeight: 1.65, marginTop: 0 }}>Enter the unique token issued for this campus. Your token must match this campus and an open election.</p>
        <label htmlFor="campus-voting-token" style={{ display: "block", color: "#e8edf1", fontSize: 13, fontWeight: 800, margin: "22px 0 9px" }}>YOUR TOKEN ID</label>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <input id="campus-voting-token" value={token} onChange={(event) => updateToken(event.target.value.split(".")[0] ?? "")}
            placeholder={`XXXX.${suffix}`} autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={9}
            style={{ flex: "1 1 210px", minWidth: 0, padding: "16px 17px", borderRadius: 12, border: "1px solid rgba(255,255,255,.24)", outline: "none", background: "#0c151d", color: "#fff", fontSize: 20, fontWeight: 900, letterSpacing: ".12em", fontFamily: "monospace" }} />
          <button type="button" onClick={validateToken} disabled={busy || token.length !== 9}
            style={{ flex: "1 1 150px", border: 0, borderRadius: 12, padding: "15px 20px", background: busy || token.length !== 9 ? "#65717a" : "linear-gradient(135deg,#ff9a50,#f36c12)", color: "#111820", fontWeight: 950, fontSize: 14, cursor: busy || token.length !== 9 ? "not-allowed" : "pointer" }}>
            {busy ? "Checking…" : "Validate token →"}
          </button>
        </div>
        <p style={{ color: "#9aa8b3", fontSize: 12, marginBottom: 0, marginTop: 10 }}>Required format: <strong style={{ color: "#ffbd91", fontFamily: "monospace" }}>XXXX.{suffix}</strong></p>
        {message ? <p role="status" aria-live="polite" style={{ marginTop: 18, padding: 13, borderRadius: 10, background: valid ? "rgba(32,199,122,.12)" : "rgba(255,255,255,.06)", border: `1px solid ${valid ? "rgba(32,199,122,.4)" : "rgba(255,255,255,.12)"}`, color: valid ? "#8be9b6" : "#ffcfaa", fontWeight: 700 }}>{message}</p> : null}
      </div>
    </section>
  );
}
