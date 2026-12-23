import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/db";
import { hashPassword, isValidPassword } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function matches(provided: string | null, expected: string | undefined) {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!matches(request.headers.get("x-feza-reset-secret"), process.env.FEZA_ADMIN_PASSWORD_RESET_SECRET)) {
    return NextResponse.json({ error: "Reset authorization is invalid or expired." }, { status: 404 });
  }

  let body: { password?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

  if (!isValidPassword(body.password)) {
    return NextResponse.json({ error: "Password must be 12–200 characters." }, { status: 400 });
  }

  const sql = getDb();
  const passwordHash = await hashPassword(body.password);

  try {
    const result = await sql.begin(async (tx) => {
      const admins = await tx`SELECT id FROM admin_users WHERE role = ${"super_admin"} AND is_active = true FOR UPDATE`;
      if (admins.length !== 1) return "account_count";
      const adminId = admins[0].id;
      await tx`UPDATE admin_users SET username = ${"sharkwire"}, password_hash = ${passwordHash} WHERE id = ${adminId}`;
      await tx`UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = ${adminId} AND revoked_at IS NULL`;
      await tx`INSERT INTO audit_logs (admin_id, actor_type, event, target_type, metadata)
        VALUES (${adminId}, ${"system"}, ${"super_admin_password_reset"}, ${"admin_user"}, ${JSON.stringify({ username: "sharkwire" })}::jsonb)`;
      return "ok";
    });
    if (result === "account_count") return NextResponse.json({ error: "Expected exactly one active Super Admin account. No changes were made." }, { status: 409 });
    return NextResponse.json({ reset: true, message: "Password reset. Existing admin sessions were revoked." });
  } catch {
    return NextResponse.json({ error: "Reset failed. Check database schema and deployment logs." }, { status: 500 });
  }
}
