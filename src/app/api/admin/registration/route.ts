import { NextRequest, NextResponse } from "next/server";
import { hashPassword, isValidPassword } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const campusSlugs = ["feza-boys", "feza-girls", "feza-primary"] as const;

export async function POST(request: NextRequest) {
  let body: { fullName?: unknown; username?: unknown; email?: unknown; campus?: unknown; password?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request." }, { status: 400 }); }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim().replace(/\s+/g, " ") : "";
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const campus = typeof body.campus === "string" ? body.campus : "";

  if (fullName.length < 2 || fullName.length > 100 ||
      !/^[a-z0-9_-]{3,40}$/.test(username) || username === "sharkwire" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      !campusSlugs.includes(campus as typeof campusSlugs[number]) ||
      !isValidPassword(body.password)) {
    return NextResponse.json({ error: "Enter valid details and a password of at least 12 characters." }, { status: 400 });
  }

  const sql = getDb();
  const passwordHash = await hashPassword(body.password);
  try {
    const result = await sql.begin(async tx => {
      const existing = await tx`
        SELECT id FROM admin_users WHERE lower(email) = ${email} OR username = ${username}
        UNION ALL
        SELECT id FROM campus_admin_applications
        WHERE status = 'pending' AND (lower(email) = ${email} OR username = ${username})
        LIMIT 1
      `;
      if (existing.length) return "duplicate" as const;
      const campuses = await tx`SELECT id FROM campuses WHERE slug = ${campus}`;
      if (!campuses[0]) return "campus" as const;
      await tx`
        INSERT INTO campus_admin_applications (campus_id, full_name, username, email, password_hash)
        VALUES (${campuses[0].id}, ${fullName}, ${username}, ${email}, ${passwordHash})
      `;
      return "created" as const;
    });
    if (result === "duplicate") return NextResponse.json({ error: "That email or username is already registered or awaiting approval." }, { status: 409 });
    if (result === "campus") return NextResponse.json({ error: "Selected campus not found." }, { status: 404 });
    return NextResponse.json({ submitted: true, message: "Your application has been submitted. A Super Admin must approve it before you can sign in." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "We could not submit your application. Check whether your email or username is already in use." }, { status: 409 });
  }
}
