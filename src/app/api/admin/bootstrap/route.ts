import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/db";
import { hashPassword, isValidPassword } from "@/lib/admin-auth";
export const runtime = "nodejs"; export const dynamic = "force-dynamic";
function secretMatches(provided: string | null, expected: string | undefined) { if (!provided || !expected) return false; const a = Buffer.from(provided); const b = Buffer.from(expected); return a.length === b.length && timingSafeEqual(a, b); }
export async function POST(request: NextRequest) {
  if (!secretMatches(request.headers.get("x-feza-bootstrap-secret"), process.env.FEZA_ADMIN_BOOTSTRAP_SECRET)) return NextResponse.json({ error: "Not found." }, { status: 404 });
  let body: { email?: unknown; username?: unknown; password?: unknown }; try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const username = typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^[a-z0-9_-]{3,40}$/.test(username) || !isValidPassword(body.password)) return NextResponse.json({ error: "Provide a valid email, username (3–40 letters/numbers), and password of at least 12 characters." }, { status: 400 });
  const sql = getDb(); const passwordHash = await hashPassword(body.password);
  try {
    const created = await sql.begin(async (tx) => {
      await tx`SELECT pg_advisory_xact_lock(731902114)`;
      const existing = await tx`SELECT id FROM admin_users WHERE role = ${"super_admin"} LIMIT 1`;
      if (existing.length) return false;
      await tx`INSERT INTO admin_users (email, username, password_hash, role, election_id) VALUES (${email}, ${username}, ${passwordHash}, ${"super_admin"}, NULL)`;
      await tx`INSERT INTO audit_logs (actor_type, event, target_type, metadata) VALUES (${"system"}, ${"super_admin_bootstrapped"}, ${"admin_user"}, ${JSON.stringify({ email, username })}::jsonb)`;
      return true;
    });
    if (!created) return NextResponse.json({ error: "Initial administrator has already been created." }, { status: 409 });
    return NextResponse.json({ created: true, message: "Initial super administrator created. Remove FEZA_ADMIN_BOOTSTRAP_SECRET from Vercel now." }, { status: 201 });
  } catch { return NextResponse.json({ error: "Administrator could not be created. Check that the email and username are unused." }, { status: 409 }); }
}