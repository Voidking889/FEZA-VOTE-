import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  ADMIN_SESSION_COOKIE,
  getAdminSession,
  hashPassword,
  hashSessionToken,
  isValidPassword,
  readCookie,
  verifyPassword,
  writeAdminAudit,
} from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const session = await getAdminSession(request);
  if (!session || session.role !== "super_admin") {
    return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  }

  let body: { currentPassword?: unknown; newPassword?: unknown; confirmPassword?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

  if (typeof body.currentPassword !== "string" || !isValidPassword(body.newPassword) ||
      body.confirmPassword !== body.newPassword) {
    return NextResponse.json({ error: "Check your current password and new password. New passwords must be at least 12 characters and match." }, { status: 400 });
  }
  if (body.currentPassword === body.newPassword) {
    return NextResponse.json({ error: "Choose a password different from your current password." }, { status: 400 });
  }

  const sql = getDb();
  const rows = await sql`SELECT password_hash FROM admin_users WHERE id = ${session.id} AND role = ${"super_admin"} AND is_active = true LIMIT 1`;
  if (!rows[0] || !(await verifyPassword(body.currentPassword, rows[0].password_hash))) {
    return NextResponse.json({ error: "Your current password is incorrect." }, { status: 401 });
  }

  const passwordHash = await hashPassword(body.newPassword);
  await sql.begin(async (tx) => {
    await tx`UPDATE admin_users SET password_hash = ${passwordHash}, failed_attempts = 0, locked_until = NULL WHERE id = ${session.id} AND role = ${"super_admin"}`;
    // Revoke every active admin session, including this one, so the new password
    // is required at the next sign-in on every device.
    await tx`UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = ${session.id} AND revoked_at IS NULL`;
    await tx`INSERT INTO audit_logs (admin_id, actor_type, event, target_type, target_id, metadata)
      VALUES (${session.id}, ${"admin"}, ${"super_admin_password_changed"}, ${"admin_user"}, ${session.id}, ${JSON.stringify({ sessionsRevoked: true })}::jsonb)`;
  });

  const response = NextResponse.json({ changed: true, message: "Password changed. Please sign in again with your new password." });
  response.cookies.set({ name: ADMIN_SESSION_COOKIE, value: "", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  await writeAdminAudit(session.id, null, "super_admin_password_change_completed", request);
  return response;
}
