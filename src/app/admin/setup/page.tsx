"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";

const inputStyle = {
  width: "100%", boxSizing: "border-box" as const, border: "1px solid #ffffff20",
  borderRadius: 13, padding: "15px 16px", background: "#0b1420", color: "#f8fafc",
  outlineColor: "#ff7a1a", fontSize: 15,
};
const labelStyle = { display: "grid", gap: 8, color: "#dce5ed", fontSize: 13, fontWeight: 650 as const };
const primaryButton = {
  border: 0, borderRadius: 13, padding: "15px 20px", background: "linear-gradient(135deg,#ff9a3d,#f46b12)",
  color: "#111827", fontWeight: 900 as const, fontSize: 14, cursor: "pointer",
};
const secondaryButton = {
  border: "1px solid #ffffff24", borderRadius: 13, padding: "14px 18px",
  background: "#ffffff08", color: "#e5edf5", fontWeight: 750 as const, cursor: "pointer",
};

export default function AdminSetupPage() {
  const [authorization, setAuthorization] = useState("");
  const [step, setStep] = useState(0);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("sharkwire");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const fragment = window.location.hash;
    if (fragment.startsWith("#setup=")) {
      try {
        const token = decodeURIComponent(fragment.slice(7));
        if (token) setAuthorization(token);
      } catch {
        setAuthorization("");
      }
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  const passwordChecks = useMemo(() => [
    { label: "At least 12 characters", ok: password.length >= 12 },
    { label: "An uppercase and a lowercase letter", ok: /[A-Z]/.test(password) && /[a-z]/.test(password) },
    { label: "At least one number", ok: /[0-9]/.test(password) },
    { label: "At least one symbol", ok: /[^A-Za-z0-9]/.test(password) },
  ], [password]);
  const strength = passwordChecks.filter((item) => item.ok).length;

  function continueStep() {
    setError("");
    if (step === 1) {
      if (fullName.trim().length < 2) { setError("Enter your full name."); return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("Enter a valid email address."); return; }
      if (!/^[A-Za-z0-9_-]{3,40}$/.test(username)) { setError("Username must be 3–40 characters using letters, numbers, _ or -."); return; }
    }
    if (step === 2) {
      if (password.length < 12 || strength < 3) { setError("Choose a stronger password using at least three of the four requirements."); return; }
      if (password !== confirmation) { setError("Your passwords do not match."); return; }
    }
    setStep((current) => Math.min(3, current + 1));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!authorization) { setError("This private setup link is missing its authorization. Reopen the secure link provided by the system owner."); return; }
    setLoading(true);
    try {
      const response = await fetch("/api/admin/bootstrap", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-feza-bootstrap-secret": authorization },
        body: JSON.stringify({ fullName, email, username, password }),
      });
      const data = await response.json();
      if (!response.ok) { setError(data.error ?? "Account setup could not be completed."); return; }
      setPassword("");
      setConfirmation("");
      setAuthorization("");
      setMessage("Your super administrator account has been created successfully.");
    } catch {
      setError("Connection problem. Please check your internet and try again.");
    } finally {
      setLoading(false);
    }
  }

  const steps = ["Welcome", "Your details", "Security", "Review"];
  const shell: React.CSSProperties = {
    minHeight: "100vh", padding: "28px 16px", display: "grid", placeItems: "center",
    background: "radial-gradient(ellipse at 15% 0%,#253b50 0%,transparent 42%), radial-gradient(ellipse at 90% 85%,#402719 0%,transparent 35%), #080f19",
    color: "#f8fafc", fontFamily: "Arial, sans-serif",
  };
  const panel: React.CSSProperties = {
    width: "min(100%, 560px)", border: "1px solid #ffffff1c", borderRadius: 26,
    padding: "clamp(22px,5vw,38px)", background: "linear-gradient(145deg,#172638f2,#101a28f5)",
    boxShadow: "0 28px 90px #0009", backdropFilter: "blur(18px)",
  };

  return (
    <main style={shell}>
      <section style={panel}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
          <Link href="/" style={{ color: "#ff9a3d", textDecoration: "none", fontWeight: 950, letterSpacing: ".14em", fontSize: 13 }}>FEZA VOTE</Link>
          <span style={{ color: "#9eacbb", fontSize: 11, letterSpacing: ".12em" }}>ADMINISTRATION / SETUP</span>
        </div>

        {message ? (
          <div style={{ textAlign: "center", padding: "54px 4px 20px" }}>
            <div style={{ width: 72, height: 72, margin: "0 auto 22px", borderRadius: 24, display: "grid", placeItems: "center", background: "#10b98120", color: "#6ee7b7", fontSize: 34 }}>✓</div>
            <p style={{ color: "#6ee7b7", fontSize: 11, fontWeight: 900, letterSpacing: ".18em" }}>SETUP COMPLETE</p>
            <h1 style={{ fontSize: 30, letterSpacing: "-.04em", margin: "10px 0" }}>You&apos;re all set.</h1>
            <p style={{ color: "#a9b7c6", lineHeight: 1.7 }}>{message} You can now sign in with your username and password.</p>
            <Link href="/admin/login" style={{ ...primaryButton, display: "inline-block", marginTop: 18, textDecoration: "none" }}>Go to administrator sign in →</Link>
            <p style={{ color: "#77889a", fontSize: 12, marginTop: 24 }}>For security, remove the temporary setup secret from your Vercel environment variables and redeploy.</p>
          </div>
        ) : !authorization ? (
          <div style={{ padding: "48px 2px 16px" }}>
            <div style={{ width: 58, height: 58, borderRadius: 18, display: "grid", placeItems: "center", background: "#f973161c", color: "#ffad70", fontSize: 25 }}>⌑</div>
            <p style={{ color: "#ffad70", fontSize: 11, fontWeight: 900, letterSpacing: ".18em", marginTop: 28 }}>PRIVATE ACCOUNT ACTIVATION</p>
            <h1 style={{ fontSize: 29, lineHeight: 1.15, letterSpacing: "-.04em", margin: "10px 0" }}>A secure link is required.</h1>
            <p style={{ color: "#a9b7c6", lineHeight: 1.75 }}>The initial super administrator account can only be created through a private, one-time setup link. This page cannot be used by the public to claim administrator access.</p>
            <div style={{ border: "1px solid #ffffff16", borderRadius: 14, padding: 15, background: "#ffffff08", color: "#9eacbb", fontSize: 12, lineHeight: 1.7, marginTop: 20 }}>Ask the project owner to open the private setup link. The authorization is carried in the link fragment and is removed from the address bar as soon as this page loads.</div>
            <Link href="/" style={{ display: "inline-block", color: "#ffad70", marginTop: 24, fontSize: 13, textDecoration: "none" }}>← Return to FEZA-VOTE</Link>
          </div>
        ) : (
          <>
            <div style={{ marginTop: 34 }}>
              <p style={{ color: "#ffad70", fontSize: 11, fontWeight: 900, letterSpacing: ".18em", margin: 0 }}>SUPER ADMINISTRATOR · FIRST-TIME SETUP</p>
              <h1 style={{ fontSize: 30, lineHeight: 1.15, letterSpacing: "-.045em", margin: "10px 0 8px" }}>{["Welcome aboard.", "Let's create your profile.", "Protect your account.", "Ready to launch."][step]}</h1>
              <p style={{ color: "#9eacbb", lineHeight: 1.65, margin: 0 }}>{["Set up the main control account for the FEZA-VOTE platform. This guided setup takes just a few minutes.", "These details identify you as the owner of the FEZA-VOTE administration platform.", "Create a strong password. Your account will have access to all three campuses.", "Check your details before creating the super administrator account."][step]}</p>
            </div>

            <div style={{ display: "flex", gap: 6, margin: "28px 0 10px" }}>
              {steps.map((name, index) => (
                <div key={name} style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ height: 4, borderRadius: 99, background: index <= step ? "#ff8125" : "#ffffff18", transition: "background .25s" }} />
                  <div style={{ color: index === step ? "#ffd0a8" : "#718196", fontSize: 10, marginTop: 8, whiteSpace: "nowrap" }}>{index + 1}. {name}</div>
                </div>
              ))}
            </div>

            <form onSubmit={step === 3 ? submit : (event) => { event.preventDefault(); continueStep(); }} style={{ marginTop: 28 }}>
              {step === 0 && (
                <div style={{ display: "grid", gap: 13 }}>
                  {[
                    ["01", "One central administrator", "Manage and supervise Feza Boys, Feza Girls and Feza Primary."],
                    ["02", "Campus-level control", "Campus administrators can be added later with limited permissions."],
                    ["03", "Secure by design", "Your password is hashed before storage and your admin session is protected."],
                  ].map(([number, title, description]) => (
                    <div key={number} style={{ display: "flex", gap: 14, padding: 16, borderRadius: 15, border: "1px solid #ffffff14", background: "#ffffff06" }}>
                      <span style={{ color: "#ff9a3d", fontWeight: 900, fontSize: 12 }}>{number}</span>
                      <div><div style={{ fontWeight: 800, fontSize: 14 }}>{title}</div><div style={{ color: "#91a1b2", fontSize: 12, lineHeight: 1.55, marginTop: 5 }}>{description}</div></div>
                    </div>
                  ))}
                </div>
              )}

              {step === 1 && (
                <div style={{ display: "grid", gap: 17 }}>
                  <label style={labelStyle}>Full name<input required autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" style={inputStyle} /></label>
                  <label style={labelStyle}>Email address<input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" style={inputStyle} /></label>
                  <label style={labelStyle}>Administrator username<input required minLength={3} maxLength={40} pattern="[A-Za-z0-9_-]+" autoComplete="username" value={username} onChange={(e) => setUsername(e.target.value)} style={inputStyle} /><span style={{ color: "#7f90a2", fontSize: 11, fontWeight: 400 }}>3–40 characters. Letters, numbers, underscores and hyphens only.</span></label>
                </div>
              )}

              {step === 2 && (
                <div style={{ display: "grid", gap: 17 }}>
                  <label style={labelStyle}>Create password
                    <div style={{ position: "relative" }}>
                      <input required type={showPassword ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create a strong password" style={{ ...inputStyle, paddingRight: 76 }} />
                      <button type="button" onClick={() => setShowPassword((value) => !value)} style={{ position: "absolute", right: 12, top: 11, border: 0, background: "transparent", color: "#ffad70", padding: 7, cursor: "pointer" }}>{showPassword ? "Hide" : "Show"}</button>
                    </div>
                  </label>
                  <div style={{ display: "flex", gap: 5 }}>
                    {[1,2,3,4].map((n) => <div key={n} style={{ height: 5, flex: 1, borderRadius: 9, background: strength >= n ? (strength === 4 ? "#10b981" : "#f59e0b") : "#ffffff18" }} />)}
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 9 }}>
                    {passwordChecks.map((item) => <div key={item.label} style={{ color: item.ok ? "#6ee7b7" : "#8493a3", fontSize: 11 }}> {item.ok ? "✓" : "○"} {item.label}</div>)}
                  </div>
                  <label style={labelStyle}>Confirm password<input required type={showPassword ? "text" : "password"} autoComplete="new-password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} placeholder="Enter the password again" style={inputStyle} /></label>
                  {confirmation && <p style={{ color: password === confirmation ? "#6ee7b7" : "#fca5a5", fontSize: 12, margin: 0 }}>{password === confirmation ? "✓ Passwords match" : "Passwords do not match yet"}</p>}
                </div>
              )}

              {step === 3 && (
                <div style={{ display: "grid", gap: 10 }}>
                  {[["Full name", fullName], ["Email address", email], ["Username", username], ["Password", "•".repeat(Math.min(password.length, 20))]].map(([label, value]) => (
                    <div key={label} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "14px 15px", border: "1px solid #ffffff14", borderRadius: 12, background: "#ffffff06" }}>
                      <span style={{ color: "#8fa0b2", fontSize: 12 }}>{label}</span><strong style={{ color: "#edf3f8", fontSize: 12, textAlign: "right", overflowWrap: "anywhere" }}>{value}</strong>
                    </div>
                  ))}
                  <p style={{ color: "#9eacbb", fontSize: 12, lineHeight: 1.65 }}>This creates the single initial super administrator. Additional campus administrators can be added later from the protected admin dashboard.</p>
                </div>
              )}

              {error && <p role="alert" style={{ color: "#fca5a5", background: "#7f1d1d30", border: "1px solid #ef444433", padding: 12, borderRadius: 10, fontSize: 12, lineHeight: 1.5 }}>{error}</p>}
              <div style={{ display: "flex", gap: 10, marginTop: 26 }}>
                {step > 0 && <button type="button" onClick={() => { setError(""); setStep((current) => current - 1); }} style={{ ...secondaryButton, flex: 1 }}>← Back</button>}
                {step < 3 ? <button type="submit" style={{ ...primaryButton, flex: 2 }}>Continue →</button> : <button type="submit" disabled={loading} style={{ ...primaryButton, flex: 2, opacity: loading ? .65 : 1 }}>{loading ? "Creating account…" : "Create super admin ✓"}</button>}
              </div>
            </form>
            <p style={{ color: "#66788b", fontSize: 10, textAlign: "center", lineHeight: 1.6, marginTop: 25 }}>PRIVATE INITIAL SETUP · ONE SUPER ADMIN · FEZA-VOTE</p>
          </>
        )}
      </section>
    </main>
  );
}
