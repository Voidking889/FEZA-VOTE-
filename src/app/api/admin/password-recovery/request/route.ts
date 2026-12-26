import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";
import { sendAdminPasswordResetEmail } from "@/lib/admin-password-recovery";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: { email?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ message: "If that email belongs to a campus administrator, a recovery link will be sent." }); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return NextResponse.json({ message: "If that email belongs to a campus administrator, a recovery link will be sent." });
  }

  const sql = getDb();
  const admins = await sql`SELECT id, email FROM admin_users WHERE lower(email) = ${email} AND role = 'election_admin' AND is_active = true LIMIT 1`;
  if (!admins[0]) return NextResponse.json({ message: "If that email belongs to a campus administrator, a recovery link will be sent." });

  const recent = await sql`SELECT COUNT(*)::int AS count FROM admin_password_resets WHERE admin_id = ${admins[0].id} AND created_at > now() - interval '1 hour'`;
  if (Number(recent[0]?.count ?? 0) >= 3) {
    return NextResponse.json({ message: "If that email belongs to a campus administrator, a recovery link will be sent." });
  }

  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  await sql`UPDATE admin_password_resets SET used_at = now() WHERE admin_id = ${admins[0].id} AND used_at IS NULL`;
  await sql`INSERT INTO admin_password_resets (admin_id, token_hash, expires_at, request_ip)
    VALUES (${admins[0].id}, ${tokenHash}, now() + interval '30 minutes', ${request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null})`;

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const resetUrl = `${baseUrl.replace(/\/$/, "")}/admin/reset-password?token=${encodeURIComponent(token)}`;
  try {
    await sendAdminPasswordResetEmail(admins[0].email, resetUrl);
  } catch (error) {
    console.error("Campus admin password recovery email failed:", error);
    await sql`UPDATE admin_password_resets SET used_at = now() WHERE token_hash = ${tokenHash}`;
  }
  return NextResponse.json({ message: "If that email belongs to a campus administrator, a recovery link will be sent." });
}
