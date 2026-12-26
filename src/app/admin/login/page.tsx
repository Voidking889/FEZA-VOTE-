"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
export default function AdminLoginPage() {
  const [username, setUsername] = useState(""); const [password, setPassword] = useState(""); const [showPassword, setShowPassword] = useState(false); const [error, setError] = useState(""); const [loading, setLoading] = useState(false);
  const [recover, setRecover] = useState(false); const [email, setEmail] = useState(""); const [recoverMessage, setRecoverMessage] = useState(""); const [recoverError, setRecoverError] = useState(""); const [recoverLoading, setRecoverLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await fetch("/api/admin/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Unable to sign in."); return; }
      window.location.assign("/admin");
    } catch { setError("Network error. Please try again."); } finally { setLoading(false); }
  }
  async function requestRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setRecoverError(""); setRecoverMessage(""); setRecoverLoading(true);
    try {
      const response = await fetch("/api/admin/password-recovery/request", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const data = await response.json();
      if (!response.ok) { setRecoverError(data.error ?? "Could not process the request."); return; }
      setRecoverMessage(data.message ?? "If that email belongs to a campus administrator, a recovery link will be sent.");
    } catch { setRecoverError("Network error. Please try again."); }
    finally { setRecoverLoading(false); }
  }
  return <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, background: "radial-gradient(circle at 50% 10%, #263746, #101820 58%)" }}>
    <section style={{ width: "min(100%, 440px)", padding: 32, border: "1px solid #ffffff20", borderRadius: 24, background: "#17232ddd", boxShadow: "0 24px 80px #0007" }}>
      <Link href="/" style={{ color: "#ff9a50", fontWeight: 800, letterSpacing: ".12em", fontSize: 13 }}>FEZA VOTE</Link>
      <p style={{ color: "#ffad70", fontSize: 11, fontWeight: 800, letterSpacing: ".16em", marginTop: 34 }}>SECURE ADMINISTRATION</p>
      <h1 style={{ fontSize: 32, letterSpacing: "-.05em", margin: "8px 0" }}>{recover ? "Password recovery" : "Administrator sign in"}</h1>
      {recover ? <>
        <p style={{ color: "#9aa8b3", lineHeight: 1.6, marginBottom: 22 }}>Enter the email address registered to your campus administrator account. We will send a secure, time-limited reset link if it matches.</p>
        <form onSubmit={requestRecovery} style={{ display: "grid", gap: 16 }}>
          <label style={{ display: "grid", gap: 8, color: "#d8e0e5", fontSize: 13 }}>Registered email<input type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} style={fieldStyle} /></label>
          {recoverError && <p role="alert" style={{ color: "#ff9b9b", fontSize: 13 }}>{recoverError}</p>}
          {recoverMessage && <p role="status" style={{ color: "#86efac", fontSize: 13, lineHeight: 1.6 }}>{recoverMessage}</p>}
          <button disabled={recoverLoading} type="submit" style={buttonStyle}>{recoverLoading ? "Sending…" : "Send recovery email"}</button>
          <button type="button" onClick={() => { setRecover(false); setRecoverMessage(""); setRecoverError(""); }} style={secondaryStyle}>Back to sign in</button>
        </form>
      </> : <>
        <p style={{ color: "#9aa8b3", lineHeight: 1.6, marginBottom: 28 }}>Sign in using your administrator username or email address and password.</p>
        <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
          <label style={{ display: "grid", gap: 8, color: "#d8e0e5", fontSize: 13 }}>Username or email<input type="text" autoComplete="username" required minLength={3} maxLength={254} value={username} onChange={(e) => setUsername(e.target.value)} style={fieldStyle} /></label>
          <label style={{ display: "grid", gap: 8, color: "#d8e0e5", fontSize: 13 }}>Password<input type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} style={fieldStyle} /><span style={{ display: "flex", alignItems: "center", gap: 7, fontWeight: 400 }}><input type="checkbox" checked={showPassword} onChange={e => setShowPassword(e.target.checked)} /> Show password</span></label>
          {error ? <p role="alert" style={{ color: "#ff9b9b", fontSize: 13, margin: 0 }}>{error}</p> : null}
          <button disabled={loading} type="submit" style={buttonStyle}>{loading ? "Signing in…" : "Sign in securely"}</button>
        </form>
        <button type="button" onClick={() => { setRecover(true); setError(""); }} style={{ marginTop: 18, border: 0, padding: 0, background: "transparent", color: "#ffad70", cursor: "pointer", fontWeight: 700 }}>Forgot password?</button>
        <p style={{ color: "#9aa8b3", fontSize: 13, marginTop: 18 }}>New campus administrator? <Link href="/admin/register" style={{ color: "#ffad70", fontWeight: 800 }}>Request an account</Link></p>
      </>}
      <p style={{ color: "#71818c", fontSize: 11, lineHeight: 1.6, marginTop: 22 }}>Administrator access is monitored. Repeated failed sign-in attempts temporarily lock the account.</p>
    </section>
  </main>;
}
const fieldStyle = { width: "100%", border: "1px solid #ffffff24", borderRadius: 10, padding: "13px 14px", background: "#0f1921", color: "#f7f8fa", outlineColor: "#f47b20" } as const;
const buttonStyle = { border: 0, borderRadius: 12, padding: 15, background: "#f47b20", color: "#101820", fontWeight: 900, cursor: "pointer" } as const;
const secondaryStyle = { border: "1px solid #ffffff24", borderRadius: 12, padding: 13, background: "transparent", color: "#d8e0e5", fontWeight: 700, cursor: "pointer" } as const;