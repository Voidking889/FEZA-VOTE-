import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { getDb } from "@/lib/db";
import { hashPassword, isValidPassword } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: { token?: unknown; password?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  if (typeof body.token !== "string" || body.token.length < 30 || body.token.length > 200 || !isValidPassword(body.password)) {
    return NextResponse.json({ error: "The reset link or password is invalid. Use a password of at least 12 characters." }, { status: 400 });
  }

  const tokenHash = createHash("sha256").update(body.token).digest("hex");
  const passwordHash = await hashPassword(body.password);
  const sql = getDb();
  const outcome = await sql.begin(async tx => {
    const rows = await tx`SELECT r.id, r.admin_id FROM admin_password_resets r
      JOIN admin_users a ON a.id = r.admin_id
      WHERE r.token_hash = ${tokenHash} AND r.used_at IS NULL
        AND r.expires_at > now() AND a.role = 'election_admin' AND a.is_active = true
      FOR UPDATE OF r, a`;
    if (!rows[0]) return false;
    const adminId = rows[0].admin_id;
    await tx`UPDATE admin_users SET password_hash = ${passwordHash}, failed_attempts = 0, locked_until = NULL WHERE id = ${adminId}`;
    await tx`UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = ${adminId} AND revoked_at IS NULL`;
    await tx`UPDATE admin_password_resets SET used_at = now() WHERE admin_id = ${adminId} AND used_at IS NULL`;
    await tx`INSERT INTO audit_logs (admin_id, actor_type, event, target_type, target_id, metadata)
      VALUES (${adminId}, 'system', 'campus_admin_password_reset', 'admin_user', ${adminId}, '{}'::jsonb)`;
    return true;
  });
  if (!outcome) return NextResponse.json({ error: "This reset link is invalid, expired, or has already been used. Request a new one." }, { status: 400 });
  return NextResponse.json({ reset: true, message: "Password updated. Please sign in with your new password." });
}
