import { NextRequest, NextResponse } from "next/server";
import { getAdminSession, hashPassword, isValidPassword } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const campusSlugs = ["feza-boys", "feza-girls", "feza-primary"] as const;

export async function GET(request: NextRequest) {
  const session = await getAdminSession(request);
  if (!session || session.role !== "super_admin") {
    return NextResponse.json({ error: "Super Admin access required." }, { status: 403 });
  }

  const sql = getDb();
  const rows = await sql`
    SELECT a.id, a.full_name, a.username, a.email, a.is_active, a.created_at,
      a.election_id, c.slug AS campus_slug, c.name AS campus_name
    FROM admin_users a
    LEFT JOIN elections e ON e.id = a.election_id
    LEFT JOIN campuses c ON c.id = COALESCE(a.campus_id, e.campus_id)
    WHERE a.role = 'election_admin'
    ORDER BY c.name NULLS LAST, a.created_at DESC
  `;
  return NextResponse.json({ admins: rows });
}

export async function POST(request: NextRequest) {
  const session = await getAdminSession(request);
  if (!session || session.role !== "super_admin") {
    return NextResponse.json({ error: "Only the Super Admin can create campus administrators." }, { status: 403 });
  }

  let body: { fullName?: unknown; username?: unknown; email?: unknown; campus?: unknown; password?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim().replace(/\s+/g, " ") : "";
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const campus = typeof body.campus === "string" ? body.campus : "";

  if (fullName.length < 2 || fullName.length > 100 ||
      !/^[a-z0-9_-]{3,40}$/.test(username) || username === "sharkwire" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !campusSlugs.includes(campus as typeof campusSlugs[number]) ||
      !isValidPassword(body.password)) {
    return NextResponse.json({ error: "Enter a valid name, username, email, campus and a password of at least 12 characters." }, { status: 400 });
  }

  const sql = getDb();
  const passwordHash = await hashPassword(body.password);
  try {
    const created = await sql.begin(async (tx) => {
      const campuses = await tx`
        SELECT id, name FROM campuses WHERE slug = ${campus} FOR UPDATE
      `;
      if (!campuses[0]) return { missingCampus: true as const };
      const elections = await tx`
        SELECT id FROM elections WHERE campus_id = ${campuses[0].id}
        ORDER BY created_at DESC LIMIT 1
      `;
      const electionId = elections[0]?.id ?? null;
      const rows = await tx`
        INSERT INTO admin_users (full_name, username, email, password_hash, role, campus_id, election_id, is_active)
        VALUES (${fullName}, ${username}, ${email}, ${passwordHash}, 'election_admin', ${campuses[0].id}, ${electionId}, true)
        RETURNING id, full_name, username, email, is_active
      `;
      await tx`
        INSERT INTO audit_logs (admin_id, election_id, actor_type, event, target_type, target_id, metadata)
        VALUES (${session.id}, ${electionId}, 'admin', 'campus_admin_created', 'admin_user', ${rows[0].id},
          ${JSON.stringify({ username, email, campus })}::jsonb)
      `;
      return { admin: rows[0], campusName: campuses[0].name };
    });
    if ("missingCampus" in created) {
      return NextResponse.json({ error: "The selected campus was not found." }, { status: 404 });
    }
    return NextResponse.json({ created: true, admin: created.admin, campusName: created.campusName,
      message: "Campus administrator created. They can sign in now; campus election tools become available when an election is created." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "That username or email may already be in use. Choose different details and try again." }, { status: 409 });
  }
}
