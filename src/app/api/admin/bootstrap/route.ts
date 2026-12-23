import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/db";
import { hashPassword, isValidPassword } from "@/lib/admin-auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function secretMatches(provided: string | null, expected: string | undefined) {
  if (!provided || !expected) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  // The secret is delivered through a private one-time URL fragment by the setup
  // page. Fragments are never sent in HTTP requests or server access logs.
  if (!secretMatches(request.headers.get("x-feza-bootstrap-secret"), process.env.FEZA_ADMIN_BOOTSTRAP_SECRET)) {
    return NextResponse.json({ error: "Setup authorization is invalid or expired." }, { status: 404 });
  }

  let body: { fullName?: unknown; email?: unknown; username?: unknown; password?: unknown };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }

  const fullName = typeof body.fullName === "string" ? body.fullName.trim().replace(/\\s+/g, " ") : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";

  if (fullName.length < 2 || fullName.length > 100 ||
      !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email) ||
      !/^[a-z0-9_-]{3,40}$/.test(username) ||
      !isValidPassword(body.password)) {
    return NextResponse.json({ error: "Check your name, email, username and password requirements." }, { status: 400 });
  }

  const sql = getDb();
  const passwordHash = await hashPassword(body.password);

  try {
    const created = await sql.begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(731902114)`;
      const existing = await tx`SELECT id FROM admin_users WHERE role = ${"super_admin"} LIMIT 1`;
      if (existing.length) return false;

      await tx`INSERT INTO admin_users (full_name, email, username, password_hash, role, election_id)
        VALUES (${fullName}, ${email}, ${username}, ${passwordHash}, ${"super_admin"}, NULL)`;
      await tx`INSERT INTO audit_logs (actor_type, event, target_type, metadata)
        VALUES (${"system"}, ${"super_admin_bootstrapped"}, ${"admin_user"}, ${JSON.stringify({ fullName, email, username })}::jsonb)`;
      return true;
    });

    if (!created) return NextResponse.json({ error: "The initial super administrator has already been created." }, { status: 409 });
    return NextResponse.json({ created: true, message: "Super administrator account created. You can now sign in." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Account could not be created. Check that the email and username are not already in use." }, { status: 409 });
  }
}