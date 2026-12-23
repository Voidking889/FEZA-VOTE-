"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
export default function AdminLoginPage() {
  const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Unable to sign in."); return; }
      window.location.assign("/admin");
    } catch { setError("Network error. Please try again."); } finally { setLoading(false); }
  }
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "radial-gradient(circle at 50% 10%, #263746, #101820 58%)" }}>
    <section style={{ width: "min(100%, 440px)", padding: 32, border: "1px solid #ffffff20", borderRadius: 24, background: "#17232ddd", boxShadow: "0 24px 80px #0007" }}>
      <Link href="/" style={{ color: "#ff9a50", fontWeight: 800, letterSpacing: ".12em", fontSize: 13 }}>FEZA VOTE</Link>
      <p style={{ color: "#ffad70", fontSize: 11, fontWeight: 800, letterSpacing: ".16em", marginTop: 34 }}>SECURE ADMINISTRATION</p>
      <h1 style={{ fontSize: 32, letterSpacing: "-.05em", margin: "8px 0" }}>Administrator sign in</h1>
      <p style={{ color: "#9aa8b3", lineHeight: 1.6, marginBottom: 28 }}>Sign in using your administrator username and password.</p>
      <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
        <label style={{ display: "grid", gap: 8, color: "#d8e0e5", fontSize: 13 }}>Username<input type="text" autoComplete="username" required minLength={3} maxLength={40} value={username} onChange={(e) => setUsername(e.target.value)} style={fieldStyle} /></label>
        <label style={{ display: "grid", gap: 8, color: "#d8e0e5", fontSize: 13 }}>Password<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} style={fieldStyle} /></label>
        {error ? <p role="alert" style={{ color: "#ff9b9b", fontSize: 13, margin: 0 }}>{error}</p> : null}
        <button disabled={loading} type="submit" style={{ border: 0, borderRadius: 12, padding: 15, background: "#f47b20", color: "#101820", fontWeight: 900, cursor: loading ? "wait" : "pointer", opacity: loading ? .7 : 1 }}>{loading ? "Signing in…" : "Sign in securely"}</button>
      </form>
      <p style={{ color: "#71818c", fontSize: 11, lineHeight: 1.6, marginTop: 22 }}>Administrator access is monitored. Repeated failed sign-in attempts temporarily lock the account.</p>
    </section>
  </main>;
}
const fieldStyle = { width: "100%", border: "1px solid #ffffff24", borderRadius: 10, padding: "13px 14px", background: "#0f1921", color: "#f7f8fa", outlineColor: "#f47b20" } as const;