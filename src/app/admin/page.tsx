import { headers } from "next/headers";
import { redirect } from "next/navigation";
import Link from "next/link";
import { getAdminSession } from "@/lib/admin-auth";
export const dynamic = "force-dynamic";
export default async function AdminHomePage() {
  const requestHeaders = await headers();
  const session = await getAdminSession(new Request("https://feza-vote.internal/admin", { headers: requestHeaders }));
  if (!session) redirect("/admin/login");
  return <main style={{ minHeight: "100vh", padding: 24, background: "#101820", color: "#f7f8fa" }}>
    <header style={{ maxWidth: 1000, margin: "20px auto 48px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
      <Link href="/" style={{ color: "#ff9a50", fontWeight: 900 }}>FEZA VOTE</Link>
      <form action="/api/admin/logout" method="post"><button style={{ border: "1px solid #ffffff30", background: "transparent", color: "#f7f8fa", borderRadius: 9, padding: "9px 14px" }}>Sign out</button></form>
    </header>
    <section style={{ maxWidth: 1000, margin: "auto" }}>
      <p style={{ color: "#ffad70", fontSize: 12, fontWeight: 800, letterSpacing: ".16em" }}>ADMINISTRATION</p>
      <h1 style={{ fontSize: 38, letterSpacing: "-.05em", margin: "8px 0" }}>Welcome back</h1>
      <p style={{ color: "#9aa8b3" }}>{session.email} · {session.role.replace("_", " ")}</p>
      <div style={{ marginTop: 30, padding: 24, border: "1px solid #ffffff18", borderRadius: 18, background: "#17232d" }}>
        <h2 style={{ marginTop: 0 }}>Administrator access is active</h2>
        <p style={{ color: "#aeb9c2", lineHeight: 1.7 }}>Your secure session is verified. The next development step is campus election setup and role-scoped administration.</p>
        <p style={{ color: "#ffad70", fontSize: 13 }}>Access scope: {session.role === "super_admin" ? "All Feza campuses" : session.electionCampusSlug ?? "Assigned election"}</p>
      </div>
    </section>
  </main>;
}