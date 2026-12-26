"use client";

import { FormEvent, useState, type CSSProperties } from "react";
import Link from "next/link";

export default function AdminSecurityPage() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(""); setSuccess(""); setLoading(true);
    try {
      const response = await fetch("/api/admin/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Unable to change password."); return; }
      setSuccess(data.message ?? "Password changed.");
      window.setTimeout(() => window.location.assign("/admin/login"), 1600);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const field: CSSProperties = { width: "100%", boxSizing: "border-box", padding: "14px 15px", borderRadius: 10, border: "1px solid #ffffff24", background: "#0d1822", color: "#fff", outline: "none" };
  const label: CSSProperties = { display: "block", color: "#c4d0d9", fontSize: 13, fontWeight: 700, marginBottom: 8 };

  return <main style={{ minHeight: "100vh", padding: 24, background: "#101820", color: "#f7f8fa" }}>
    <div style={{ maxWidth: 650, margin: "35px auto" }}>
      <Link href="/admin" style={{ color: "#ffad70", textDecoration: "none", fontWeight: 800 }}>← Back to dashboard</Link>
      <section style={{ marginTop: 24, padding: 28, border: "1px solid #ffffff20", borderRadius: 18, background: "#17232d" }}>
        <p style={{ color: "#ffad70", fontSize: 12, fontWeight: 900, letterSpacing: ".15em" }}>ADMINISTRATOR · SECURITY</p>
        <h1 style={{ fontSize: 32, margin: "8px 0" }}>Change password</h1>
        <p style={{ color: "#9aa8b3", lineHeight: 1.6 }}>Change your own administrator password whenever needed. Your current password is required to confirm the change, and all active sessions will be signed out.</p>
        <form onSubmit={submit} style={{ display: "grid", gap: 18, marginTop: 25 }}>
          <div><label style={label} htmlFor="currentPassword">Current password</label><input id="currentPassword" type={showPasswords ? "text" : "password"} autoComplete="current-password" required value={currentPassword} onChange={e => setCurrentPassword(e.target.value)} style={field} /></div>
          <div><label style={label} htmlFor="newPassword">New password</label><input id="newPassword" type={showPasswords ? "text" : "password"} autoComplete="new-password" minLength={12} maxLength={200} required value={newPassword} onChange={e => setNewPassword(e.target.value)} style={field} /><small style={{ color: "#9aa8b3" }}>Use at least 12 characters. Choose a unique password and do not share it.</small></div>
          <div><label style={label} htmlFor="confirmPassword">Confirm new password</label><input id="confirmPassword" type={showPasswords ? "text" : "password"} autoComplete="new-password" minLength={12} maxLength={200} required value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} style={field} /></div>
          <label style={{ display: "flex", alignItems: "center", gap: 9, color: "#b8c4cd", fontSize: 13 }}><input type="checkbox" checked={showPasswords} onChange={e => setShowPasswords(e.target.checked)} /> Show passwords</label>
          {error && <p role="alert" style={{ color: "#ff8d8d", margin: 0 }}>{error}</p>}
          {success && <p role="status" style={{ color: "#70e5a5", margin: 0 }}>{success}</p>}
          <button disabled={loading} type="submit" style={{ border: 0, borderRadius: 10, padding: 15, background: "#ff6b00", color: "#fff", fontWeight: 900, cursor: loading ? "wait" : "pointer" }}>{loading ? "Updating…" : "Update password"}</button>
        </form>
      </section>
    </div>
  </main>;
}
