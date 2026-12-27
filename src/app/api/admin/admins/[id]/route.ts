import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession(request);
  if (!session || session.role !== "super_admin") {
    return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  }
  const { id } = await params;
  let body: { isActive?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  if (typeof body.isActive !== "boolean") {
    return NextResponse.json({ error: "Choose whether to activate or revoke this account." }, { status: 400 });
  }
  // Copy the validated value into a stable boolean so it remains narrowed
  // when referenced inside the database transaction callback.
  const isActive = body.isActive;

  const sql = getDb();
  const rows = await sql.begin(async (tx) => {
    const admins = await tx`SELECT id, election_id FROM admin_users WHERE id = ${id} AND role = 'election_admin' FOR UPDATE`;
    if (!admins[0]) return [];
    await tx`UPDATE admin_users SET is_active = ${isActive}, failed_attempts = 0, locked_until = NULL WHERE id = ${id} AND role = 'election_admin'`;
    if (!isActive) await tx`UPDATE admin_sessions SET revoked_at = now() WHERE admin_id = ${id} AND revoked_at IS NULL`;
    await tx`
      INSERT INTO audit_logs (admin_id, election_id, actor_type, event, target_type, target_id, metadata)
      VALUES (${session.id}, ${admins[0].election_id}, 'admin', ${isActive ? "campus_admin_access_restored" : "campus_admin_access_revoked"},
        'admin_user', ${id}, ${JSON.stringify({ isActive })}::jsonb)
    `;
    return [true];
  });
  if (!rows.length) return NextResponse.json({ error: "Campus administrator not found." }, { status: 404 });
  return NextResponse.json({ updated: true, message: isActive ? "Campus administrator access restored." : "Access revoked and active sessions ended." });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession(request);
  if (!session || session.role !== "super_admin") {
    return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  }
  const { id } = await params;
  const sql = getDb();
  const deleted = await sql.begin(async (tx) => {
    const admins = await tx`SELECT id, username, email, election_id, campus_id FROM admin_users WHERE id = ${id} AND role = 'election_admin' FOR UPDATE`;
    if (!admins[0]) return null;
    await tx`
      INSERT INTO audit_logs (admin_id, election_id, actor_type, event, target_type, target_id, metadata)
      VALUES (${session.id}, ${admins[0].election_id}, 'admin', 'campus_admin_permanently_deleted',
        'admin_user', ${id}, ${JSON.stringify({ username: admins[0].username, email: admins[0].email, campusId: admins[0].campus_id })}::jsonb)
    `;
    await tx`DELETE FROM admin_users WHERE id = ${id} AND role = 'election_admin'`;
    return admins[0];
  });
  if (!deleted) return NextResponse.json({ error: "Campus administrator not found. The Super Admin account cannot be deleted here." }, { status: 404 });
  return NextResponse.json({ deleted: true, message: `Campus administrator ${deleted.username} was permanently deleted. Campus and election data were preserved.` });
}
