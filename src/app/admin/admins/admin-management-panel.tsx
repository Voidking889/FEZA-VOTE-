"use client";

import { useEffect, useState, type FormEvent, type CSSProperties } from "react";
import Link from "next/link";

type Application = { id: string; full_name: string; username: string; email: string; campus_name: string; campus_slug: string; created_at: string };
type Admin = {
  id: string; full_name: string | null; username: string; email: string;
  is_active: boolean; created_at: string; campus_slug: string | null; campus_name: string | null;
};
const campuses = [
  { slug: "feza-boys", name: "Feza Boys" },
  { slug: "feza-girls", name: "Feza Girls" },
  { slug: "feza-primary", name: "Feza Primary" },
];
const field: CSSProperties = { width: "100%", boxSizing: "border-box", padding: "13px 14px", borderRadius: 10, border: "1px solid #ffffff24", background: "#0d1822", color: "#fff" };
const label: CSSProperties = { display: "grid", gap: 7, color: "#c4d0d9", fontSize: 13, fontWeight: 700 };

export default function AdminManagementPanel() {
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [campus, setCampus] = useState("feza-boys");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const response = await fetch("/api/admin/admins", { cache: "no-store" });
    const data = await response.json();
    if (response.ok) setAdmins(data.admins ?? []);
    else setError(data.error ?? "Could not load administrators.");
    const pending = await fetch("/api/admin/registration/applications", { cache: "no-store" });
    const pendingData = await pending.json();
    if (pending.ok) setApplications(pendingData.applications ?? []);
  }
  useEffect(() => { void load(); }, []);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/admin/admins", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, username, email, campus, password }) });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Could not create administrator."); return; }
      setMessage(data.message); setFullName(""); setUsername(""); setEmail(""); setPassword("");
      await load();
    } catch { setError("Network error. Please try again."); }
    finally { setBusy(false); }
  }


  async function reviewApplication(application: Application, decision: "approve" | "reject") {
    setError(""); setMessage("");
    const response = await fetch("/api/admin/registration/applications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: application.id, decision }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error ?? "Could not review application."); return; }
    setMessage(data.message); await load();
  }

  async function deleteAdmin(admin: Admin) {
    const confirmed = window.confirm(`Permanently delete ${admin.full_name || admin.username} (${admin.email})? This cannot be undone. Their campus and election data will remain.`);
    if (!confirmed) return;
    setError(""); setMessage(""); setBusy(true);
    try {
      const response = await fetch(`/api/admin/admins/${admin.id}`, { method: "DELETE" });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Could not permanently delete administrator."); return; }
      setMessage(data.message ?? "Campus administrator permanently deleted.");
      await load();
    } catch { setError("Network error. Please try again."); }
    finally { setBusy(false); }
  }

  async function changeStatus(admin: Admin) {
    setError(""); setMessage("");
    const response = await fetch(`/api/admin/admins/${admin.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !admin.is_active }) });
    const data = await response.json();
    if (!response.ok) { setError(data.error ?? "Could not update administrator."); return; }
    setMessage(data.message); await load();
  }

  return <main style={{ minHeight: "100vh", background: "#101820", color: "#f7f8fa", padding: 22 }}>
    <div style={{ maxWidth: 1000, margin: "auto" }}>
      <Link href="/admin" style={{ color: "#ff9a50" }}>← Admin home</Link>
      <p style={{ color: "#ffad70", fontSize: 12, fontWeight: 900, letterSpacing: ".13em", marginTop: 40 }}>SUPER ADMIN · ACCESS CONTROL</p>
      <h1 style={{ fontSize: 38, margin: "8px 0" }}>Campus administrators</h1>
      <p style={{ color: "#9aa8b3", lineHeight: 1.6 }}>Create and manage campus administrator accounts. Each account is restricted to one campus and its election.</p>

      <section style={{ marginTop: 24, padding: 22, border: "1px solid #ffffff20", borderRadius: 16, background: "#17232d" }}>
        <h2 style={{ marginTop: 0 }}>Grant campus access</h2>
        <p style={{ color: "#9aa8b3", fontSize: 13 }}>The Super Admin assigns the campus and creates the administrator&apos;s login. An election does not need to exist yet. The administrator will gain access to election tools when one is created.</p>
        <form onSubmit={create} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 14, marginTop: 18 }}>
          <label style={label}>Full name<input required minLength={2} maxLength={100} value={fullName} onChange={e => setFullName(e.target.value)} style={field} placeholder="Administrator name" /></label>
          <label style={label}>Username<input required minLength={3} maxLength={40} pattern="[A-Za-z0-9_-]+" value={username} onChange={e => setUsername(e.target.value.toLowerCase())} style={field} placeholder="e.g. boysadmin" /></label>
          <label style={label}>Email<input required type="email" value={email} onChange={e => setEmail(e.target.value)} style={field} placeholder="admin@example.com" /></label>
          <label style={label}>Assigned campus<select value={campus} onChange={e => setCampus(e.target.value)} style={field}>{campuses.map(c => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
          <label style={label}>Temporary password<input required type="password" minLength={12} maxLength={200} value={password} onChange={e => setPassword(e.target.value)} style={field} autoComplete="new-password" /><small style={{ color: "#8d9ba7", fontWeight: 400 }}>At least 12 characters. Share it privately.</small></label>
          <div style={{ display: "flex", alignItems: "end" }}><button disabled={busy} type="submit" style={{ width: "100%", border: 0, borderRadius: 10, padding: 14, background: "#ff7a1a", color: "#111820", fontWeight: 900 }}>{busy ? "Creating…" : "Grant campus access"}</button></div>
        </form>
      </section>

      {error && <p role="alert" style={{ color: "#ff9999", padding: 12, background: "#7f1d1d30", borderRadius: 10 }}>{error}</p>}
      {message && <p role="status" style={{ color: "#8be9b6", padding: 12, background: "#14532d30", borderRadius: 10 }}>{message}</p>}

      <section style={{ marginTop: 24, padding: 22, border: "1px solid #ffffff20", borderRadius: 16, background: "#17232d" }}>
        <h2 style={{ marginTop: 0 }}>Pending registration requests ({applications.length})</h2>
        <p style={{ color: "#9aa8b3", fontSize: 13 }}>Review each applicant before granting access. Approval creates their campus-restricted administrator account.</p>
        {applications.length === 0 ? <p style={{ color: "#9aa8b3" }}>No pending applications.</p> : applications.map(application => <article key={application.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap", padding: "16px 0", borderBottom: "1px solid #ffffff14" }}>
          <div><strong>{application.full_name}</strong><p style={{ color: "#9aa8b3", margin: "5px 0", fontSize: 13 }}>{application.username} · {application.email}</p><p style={{ color: "#ffbd91", margin: 0, fontSize: 12 }}>{application.campus_name} · Submitted {new Date(application.created_at).toLocaleString()}</p></div>
          <div style={{ display: "flex", gap: 8 }}><button type="button" onClick={() => void reviewApplication(application, "approve")} style={{ border: 0, borderRadius: 9, padding: "10px 13px", background: "#166534", color: "#fff", fontWeight: 800 }}>Approve</button><button type="button" onClick={() => void reviewApplication(application, "reject")} style={{ border: "1px solid #ffffff30", borderRadius: 9, padding: "10px 13px", background: "#7f1d1d50", color: "#fff", fontWeight: 800 }}>Reject</button></div>
        </article>)}
      </section>

      <section style={{ marginTop: 24, padding: 22, border: "1px solid #ffffff20", borderRadius: 16, background: "#17232d" }}>
        <h2 style={{ marginTop: 0 }}>Existing administrators</h2>
        {admins.length === 0 ? <p style={{ color: "#9aa8b3" }}>No campus administrators have been created yet.</p> : admins.map(admin => <article key={admin.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 14, flexWrap: "wrap", padding: "16px 0", borderBottom: "1px solid #ffffff14" }}>
          <div><strong>{admin.full_name || admin.username}</strong><p style={{ color: "#9aa8b3", margin: "5px 0", fontSize: 13 }}>{admin.username} · {admin.email}</p><p style={{ color: "#ffbd91", margin: 0, fontSize: 12 }}>{admin.campus_name || "No campus assigned"} · {admin.is_active ? "Active" : "Disabled"}</p></div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" onClick={() => void changeStatus(admin)} style={{ border: "1px solid #ffffff30", borderRadius: 9, padding: "10px 13px", background: admin.is_active ? "#7f1d1d40" : "#14532d50", color: "#fff", fontWeight: 800 }}>{admin.is_active ? "Revoke access" : "Restore access"}</button>
            <button type="button" disabled={busy} onClick={() => void deleteAdmin(admin)} style={{ border: "1px solid #ef444477", borderRadius: 9, padding: "10px 13px", background: "#991b1b", color: "#fff", fontWeight: 900 }}>Delete permanently</button>
          </div>
        </article>)}
      </section>
      <p style={{ color: "#7d8b96", fontSize: 12, marginTop: 18 }}>Revoking access ends active sessions. Permanent deletion removes the campus admin account and login access while preserving campus, election, voter and ballot data. The Super Admin account cannot be deleted here.</p>
    </div>
  </main>;
}
