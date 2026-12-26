import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_SECONDS, hashSessionToken, verifyPassword, writeAdminAudit } from "@/lib/admin-auth";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  let body: { username?: unknown; password?: unknown }; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const identifier = typeof body.username === "string" ? body.username.trim().toLowerCase() : ""; const password = typeof body.password === "string" ? body.password : "";
  const isUsername = /^[a-z0-9_-]{3,40}$/.test(identifier);
  const isEmail = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(identifier) && identifier.length <= 254;
  if ((!isUsername && !isEmail) || !password || password.length > 200) return NextResponse.json({ error: "Enter a valid username or email and password." }, { status: 400 });
  const sql = getDb();
  const outcome = await sql.begin(async (tx) => {
    const rows = await tx`SELECT id, username, email, password_hash, role, election_id, is_active, locked_until FROM admin_users WHERE lower(username) = ${identifier} OR lower(email) = ${identifier} FOR UPDATE`;
    const admin = rows[0]; if (!admin || !admin.is_active) return { status: "invalid" as const };
    // The reserved sharkwire account is exclusively the Super Admin identity.
    if ((admin.username === "sharkwire" && admin.role !== "super_admin") || (admin.role === "super_admin" && admin.username !== "sharkwire")) return { status: "invalid" as const };
    if (admin.locked_until && new Date(admin.locked_until).getTime() > Date.now()) return { status: "locked" as const };
    if (!(await verifyPassword(password, admin.password_hash))) { await tx`UPDATE admin_users SET failed_attempts = failed_attempts + 1, locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN now() + make_interval(mins => 15) ELSE locked_until END WHERE id = ${admin.id}`; return { status: "invalid" as const }; }
    await tx`UPDATE admin_users SET failed_attempts = 0, locked_until = NULL WHERE id = ${admin.id}`;
    return { status: "ok" as const, id: admin.id as string, email: admin.email as string, role: admin.role as string, electionId: admin.election_id as string | null };
  });
  if (outcome.status !== "ok") { const locked = outcome.status === "locked"; return NextResponse.json({ error: locked ? "Account temporarily locked. Try again later." : "Invalid username or password." }, { status: locked ? 423 : 401 }); }
  const token = randomBytes(32).toString("base64url");
  await sql`INSERT INTO admin_sessions (admin_id, token_hash, expires_at, user_agent) VALUES (${outcome.id}, ${hashSessionToken(token)}, ${new Date(Date.now() + ADMIN_SESSION_SECONDS * 1000)}, ${request.headers.get("user-agent")?.slice(0, 500) ?? null})`;
  await writeAdminAudit(outcome.id, outcome.electionId, "admin_login", request);
  const response = NextResponse.json({ authenticated: true, admin: { email: outcome.email, role: outcome.role } });
  response.cookies.set({ name: ADMIN_SESSION_COOKIE, value: token, httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: ADMIN_SESSION_SECONDS }); return response;
}