"use client";

import { useState, type FormEvent, type CSSProperties } from "react";
import Link from "next/link";

const campuses = [
  { slug: "feza-boys", name: "Feza Boys" },
  { slug: "feza-girls", name: "Feza Girls" },
  { slug: "feza-primary", name: "Feza Primary" },
];
const field: CSSProperties = { width: "100%", boxSizing: "border-box", padding: "13px 14px", borderRadius: 10, border: "1px solid #ffffff24", background: "#0d1822", color: "#fff" };
const label: CSSProperties = { display: "grid", gap: 7, color: "#c4d0d9", fontSize: 13, fontWeight: 700 };

export default function CampusAdminRegistrationPage() {
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [campus, setCampus] = useState("feza-boys");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setSuccess("");
    if (password !== confirmation) { setError("The passwords do not match."); return; }
    setBusy(true);
    try {
      const response = await fetch("/api/admin/registration", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, username, email, campus, password }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Could not submit application."); return; }
      setSuccess(data.message); setFullName(""); setUsername(""); setEmail(""); setPassword(""); setConfirmation("");
    } catch { setError("Network error. Please try again."); }
    finally { setBusy(false); }
  }

  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 20, background: "radial-gradient(circle at 50% 10%, #263746, #101820 58%)", color: "#f7f8fa" }}>
    <section style={{ width: "min(100%, 520px)", padding: 28, border: "1px solid #ffffff20", borderRadius: 22, background: "#17232dee", boxShadow: "0 24px 80px #0007" }}>
      <Link href="/admin/login" style={{ color: "#ff9a50", fontWeight: 800 }}>← Administrator sign in</Link>
      <p style={{ color: "#ffad70", fontSize: 11, fontWeight: 900, letterSpacing: ".15em", marginTop: 30 }}>CAMPUS ADMINISTRATION</p>
      <h1 style={{ fontSize: 32, margin: "8px 0" }}>Request an account</h1>
      <p style={{ color: "#9aa8b3", lineHeight: 1.6 }}>Choose your campus and submit your details. Your account will remain pending until the FEZA-VOTE Super Admin approves it.</p>
      {success ? <div role="status" style={{ padding: 14, borderRadius: 10, background: "#14532d50", color: "#9af0bd", lineHeight: 1.6 }}>{success}</div> : <form onSubmit={submit} style={{ display: "grid", gap: 14, marginTop: 20 }}>
        <label style={label}>Full name<input required minLength={2} maxLength={100} value={fullName} onChange={e => setFullName(e.target.value)} style={field} autoComplete="name" /></label>
        <label style={label}>Username<input required minLength={3} maxLength={40} pattern="[A-Za-z0-9_-]+" value={username} onChange={e => setUsername(e.target.value.toLowerCase())} style={field} autoComplete="username" /></label>
        <label style={label}>Email address<input required type="email" value={email} onChange={e => setEmail(e.target.value)} style={field} autoComplete="email" /></label>
        <label style={label}>Campus<select value={campus} onChange={e => setCampus(e.target.value)} style={field}>{campuses.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
        <label style={label}>Password<input required type={showPasswords ? "text" : "password"} minLength={12} maxLength={200} value={password} onChange={e => setPassword(e.target.value)} style={field} autoComplete="new-password" /><small style={{ color: "#8d9ba7", fontWeight: 400 }}>At least 12 characters.</small></label>
        <label style={label}>Confirm password<input required type={showPasswords ? "text" : "password"} minLength={12} maxLength={200} value={confirmation} onChange={e => setConfirmation(e.target.value)} style={field} autoComplete="new-password" /></label>
        {error && <p role="alert" style={{ color: "#ff9999", fontSize: 13 }}>{error}</p>}
        <button disabled={busy} type="submit" style={{ border: 0, borderRadius: 11, padding: 15, background: "#f47b20", color: "#101820", fontWeight: 900 }}>{busy ? "Submitting…" : "Submit for approval"}</button>
      </form>}
      <p style={{ color: "#71818c", fontSize: 11, lineHeight: 1.6, marginTop: 20 }}>Submitting this form does not grant access. Only the Super Admin can approve campus administrator accounts.</p>
    </section>
  </main>;
}
