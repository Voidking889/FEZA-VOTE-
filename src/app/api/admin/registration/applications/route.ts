import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const session = await getAdminSession(request);
  if (!session || session.role !== "super_admin") return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  const sql = getDb();
  const applications = await sql`
    SELECT r.id, r.full_name, r.username, r.email, r.status, r.created_at,
      c.slug AS campus_slug, c.name AS campus_name
    FROM campus_admin_applications r
    JOIN campuses c ON c.id = r.campus_id
    WHERE r.status = 'pending'
    ORDER BY r.created_at ASC
  `;
  return NextResponse.json({ applications });
}

export async function PATCH(request: NextRequest) {
  const session = await getAdminSession(request);
  if (!session || session.role !== "super_admin") return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  let body: { id?: unknown; decision?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }
  const id = typeof body.id === "string" ? body.id : "";
  const decision = body.decision;
  if (!/^[0-9a-f-]{36}$/i.test(id) || (decision !== "approve" && decision !== "reject")) {
    return NextResponse.json({ error: "Choose a valid application and decision." }, { status: 400 });
  }

  const sql = getDb();
  try {
    const outcome = await sql.begin(async tx => {
      const rows = await tx`
        SELECT r.*, c.name AS campus_name
        FROM campus_admin_applications r JOIN campuses c ON c.id = r.campus_id
        WHERE r.id = ${id} AND r.status = 'pending' FOR UPDATE OF r
      `;
      const app = rows[0];
      if (!app) return "missing" as const;
      if (decision === "reject") {
        await tx`UPDATE campus_admin_applications SET status = 'rejected', reviewed_by = ${session.id}, reviewed_at = now() WHERE id = ${id}`;
        await tx`INSERT INTO audit_logs (admin_id, actor_type, event, target_type, target_id, metadata)
          VALUES (${session.id}, 'admin', 'campus_admin_application_rejected', 'campus_admin_application', ${id},
          ${JSON.stringify({ username: app.username, campus: app.campus_name })}::jsonb)`;
        return "rejected" as const;
      }
      const conflicts = await tx`SELECT id FROM admin_users WHERE lower(email) = lower(${app.email}) OR username = ${app.username} LIMIT 1`;
      if (conflicts.length) return "conflict" as const;
      const elections = await tx`SELECT id FROM elections WHERE campus_id = ${app.campus_id} ORDER BY created_at DESC LIMIT 1`;
      const electionId = elections[0]?.id ?? null;
      const admins = await tx`
        INSERT INTO admin_users (full_name, username, email, password_hash, role, campus_id, election_id, is_active)
        VALUES (${app.full_name}, ${app.username}, ${app.email}, ${app.password_hash}, 'election_admin', ${app.campus_id}, ${electionId}, true)
        RETURNING id
      `;
      await tx`UPDATE campus_admin_applications SET status = 'approved', reviewed_by = ${session.id}, reviewed_at = now() WHERE id = ${id}`;
      await tx`INSERT INTO audit_logs (admin_id, election_id, actor_type, event, target_type, target_id, metadata)
        VALUES (${session.id}, ${electionId}, 'admin', 'campus_admin_application_approved', 'admin_user', ${admins[0].id},
        ${JSON.stringify({ username: app.username, campus: app.campus_name })}::jsonb)`;
      return "approved" as const;
    });
    if (outcome === "missing") return NextResponse.json({ error: "Application not found or already reviewed." }, { status: 404 });
    if (outcome === "conflict") return NextResponse.json({ error: "That email or username is already used by an administrator. Reject this application and ask the applicant to register with different details." }, { status: 409 });
    return NextResponse.json({ updated: true, message: outcome === "approved" ? "Application approved. The administrator can now sign in." : "Application rejected." });
  } catch {
    return NextResponse.json({ error: "Could not update the application. Please try again." }, { status: 409 });
  }
}
