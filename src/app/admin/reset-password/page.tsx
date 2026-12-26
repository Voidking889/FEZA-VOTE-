"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError("");
    if (!token) { setError("The reset link is missing. Request a new one."); return; }
    if (password.length < 12) { setError("Use at least 12 characters."); return; }
    if (password !== confirm) { setError("Passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/admin/password-recovery/reset", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error || "Could not reset password."); return; }
      setDone(true); setPassword(""); setConfirm("");
    } catch { setError("Network error. Please try again."); }
    finally { setBusy(false); }
  }

  const input = { width: "100%", boxSizing: "border-box" as const, padding: 13, borderRadius: 10, border: "1px solid #ffffff24", background: "#0d1822", color: "#fff" };
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "radial-gradient(circle at 50% 10%,#263746,#101820 58%)", color: "#f7f8fa", fontFamily: "Arial,sans-serif" }}>
    <section style={{ width: "min(100%,440px)", padding: 28, border: "1px solid #ffffff20", borderRadius: 22, background: "#17232ddd" }}>
      <Link href="/" style={{ color: "#ff9a50", fontWeight: 900 }}>FEZA VOTE</Link>
      <h1 style={{ fontSize: 30, marginTop: 28 }}>Set a new password</h1>
      {done ? <><p style={{ color: "#86efac", lineHeight: 1.7 }}>Your password has been changed. All previous administrator sessions have been signed out.</p><Link href="/admin/login" style={{ color: "#ffad70" }}>Return to sign in →</Link></> :
      <form onSubmit={submit} style={{ display: "grid", gap: 14 }}>
        <p style={{ color: "#9aa8b3", lineHeight: 1.6 }}>Choose a new password of at least 12 characters.</p>
        <label style={{ display: "grid", gap: 7 }}>New password<input required minLength={12} maxLength={200} type={showPasswords ? "text" : "password"} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} style={input} /></label>
        <label style={{ display: "grid", gap: 7 }}>Confirm password<input required minLength={12} maxLength={200} type={showPasswords ? "text" : "password"} autoComplete="new-password" value={confirm} onChange={e => setConfirm(e.target.value)} style={input} /></label>
        <label style={{ display: "flex", alignItems: "center", gap: 8, color: "#c4d0d9", fontSize: 13 }}><input type="checkbox" checked={showPasswords} onChange={e => setShowPasswords(e.target.checked)} /> Show passwords</label>
        {error && <p role="alert" style={{ color: "#fca5a5" }}>{error}</p>}
        <button disabled={busy} type="submit" style={{ padding: 14, border: 0, borderRadius: 10, background: "#f47b20", color: "#101820", fontWeight: 900 }}>{busy ? "Updating…" : "Update password"}</button>
      </form>}
    </section>
  </main>;
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#101820", color: "#fff" }}>Loading…</main>}><ResetPasswordForm /></Suspense>;
}
