"use client";

import { FormEvent, useEffect, useState } from "react";
import Link from "next/link";

export default function EmergencyPasswordResetPage() {
  const [secret, setSecret] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fragment = window.location.hash;
    if (fragment.startsWith("#reset=")) {
      try { setSecret(decodeURIComponent(fragment.slice(7))); } catch { setSecret(""); }
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!secret) { setError("Open the private reset link."); return; }
    if (password.length < 12) { setError("Use at least 12 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setLoading(true);
    try {
      const response = await fetch("/api/admin/emergency-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-feza-reset-secret": secret },
        body: JSON.stringify({ password }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error || "Password reset failed."); return; }
      setDone(true);
      setSecret("");
      setPassword("");
      setConfirm("");
    } catch { setError("Connection problem. Try again."); }
    finally { setLoading(false); }
  }

  const field: React.CSSProperties = { width: "100%", boxSizing: "border-box", padding: 14, borderRadius: 12, border: "1px solid #ffffff25", background: "#0b1420", color: "#fff", fontSize: 15 };
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 18, background: "radial-gradient(ellipse at 15% 0%,#253b50,transparent 42%),#080f19", color: "#f8fafc", fontFamily: "Arial,sans-serif" }}>
    <section style={{ width: "min(100%,480px)", padding: 28, borderRadius: 24, border: "1px solid #ffffff20", background: "#142235", boxShadow: "0 25px 80px #0009" }}>
      <Link href="/" style={{ color: "#ff9a3d", textDecoration: "none", fontWeight: 900 }}>FEZA VOTE</Link>
      <p style={{ color: "#ffad70", fontSize: 11, letterSpacing: ".15em", fontWeight: 800, marginTop: 30 }}>PRIVATE ACCOUNT RECOVERY</p>
      <h1 style={{ fontSize: 29, margin: "8px 0 12px" }}>Reset Super Admin password</h1>
      {done ? <><p style={{ color: "#6ee7b7", lineHeight: 1.7 }}>Password updated successfully. All existing administrator sessions have been signed out.</p><Link href="/admin/login" style={{ display: "inline-block", marginTop: 14, color: "#ffad70" }}>Go to sign in →</Link></> :
      !secret ? <p style={{ color: "#b7c4d2", lineHeight: 1.7 }}>A private reset link is required. Open the link created by the project owner.</p> :
      <form onSubmit={submit} style={{ display: "grid", gap: 15, marginTop: 20 }}>
        <label style={{ display: "grid", gap: 8, color: "#dce5ed", fontSize: 13 }}>New password<input required minLength={12} maxLength={200} autoComplete="new-password" type={show ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} style={field} /></label>
        <label style={{ display: "grid", gap: 8, color: "#dce5ed", fontSize: 13 }}>Confirm new password<input required minLength={12} maxLength={200} autoComplete="new-password" type={show ? "text" : "password"} value={confirm} onChange={e => setConfirm(e.target.value)} style={field} /></label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, color: "#9eacbb", fontSize: 12 }}><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} /> Show password</label>
        {error && <p role="alert" style={{ color: "#fca5a5", background: "#7f1d1d30", padding: 12, borderRadius: 10, fontSize: 12 }}>{error}</p>}
        <button disabled={loading} type="submit" style={{ padding: 15, border: 0, borderRadius: 12, background: "#ff8b2b", color: "#111827", fontWeight: 900, opacity: loading ? .6 : 1 }}>{loading ? "Updating…" : "Reset password"}</button>
      </form>}
    </section>
  </main>;
}
