"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
export default function AdminSetupPage() {
  const [secret, setSecret] = useState(""); const [email, setEmail] = useState(""); const [username, setUsername] = useState("sharkwire"); const [password, setPassword] = useState(""); const [confirmation, setConfirmation] = useState(""); const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setMessage("");
    if (password !== confirmation) { setError("The passwords do not match."); return; }
    setLoading(true);
    try {
      const response = await fetch("/api/admin/bootstrap", { method: "POST", headers: { "Content-Type": "application/json", "x-feza-bootstrap-secret": secret }, body: JSON.stringify({ email, username, password }) });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Initial setup failed."); return; }
      setSecret(""); setPassword(""); setConfirmation(""); setMessage("Super administrator created. Remove FEZA_ADMIN_BOOTSTRAP_SECRET from Vercel, redeploy, then sign in.");
    } catch { setError("Network error. Please try again."); } finally { setLoading(false); }
  }
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "radial-gradient(circle at 50% 10%, #263746, #101820 58%)" }}>
    <section style={{ width: "min(100%, 480px)", padding: 30, border: "1px solid #ffffff20", borderRadius: 22, background: "#17232ddd" }}>
      <Link href="/" style={{ color: "#ff9a50", fontWeight: 900 }}>FEZA VOTE</Link>
      <p style={{ color: "#ffad70", fontSize: 11, fontWeight: 800, letterSpacing: ".15em", marginTop: 30 }}>SECURE ADMINISTRATOR SETUP · v2</p>
      <h1 style={{ fontSize: 30, margin: "8px 0" }}>Create your super administrator</h1>
      <p style={{ color: "#9aa8b3", lineHeight: 1.6 }}>This setup works only while the temporary bootstrap secret is configured. It cannot create additional administrators.</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 13, marginTop: 22 }}>
        <label style={labelStyle}>Temporary bootstrap secret<input required type="password" autoComplete="off" value={secret} onChange={(e) => setSecret(e.target.value)} style={fieldStyle} /></label>
        <label style={labelStyle}>Administrator email<input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} style={fieldStyle} /></label>
        <label style={labelStyle}>Username<input required minLength={3} maxLength={40} pattern="[A-Za-z0-9_-]+" value={username} onChange={(e) => setUsername(e.target.value)} style={fieldStyle} /></label>
        <label style={labelStyle}>Password (at least 12 characters)<input required minLength={12} maxLength={200} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} style={fieldStyle} /></label>
        <label style={labelStyle}>Confirm password<input required minLength={12} maxLength={200} type="password" autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} style={fieldStyle} /></label>
        {error ? <p role="alert" style={{ color: "#ff9b9b", fontSize: 13 }}>{error}</p> : null}
        {message ? <p role="status" style={{ color: "#7ee3b0", fontSize: 13, lineHeight: 1.6 }}>{message}</p> : null}
        <button disabled={loading} type="submit" style={{ border: 0, borderRadius: 11, padding: 14, background: "#f47b20", color: "#101820", fontWeight: 900 }}>{loading ? "Creating…" : "Create initial administrator"}</button>
      </form>
      <p style={{ color: "#71818c", fontSize: 11, lineHeight: 1.6, marginTop: 18 }}>Never share the bootstrap secret or administrator password. Remove the temporary secret from Vercel immediately after setup.</p>
    </section>
  </main>;
}
