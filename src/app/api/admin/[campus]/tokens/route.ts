import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const campusSuffix: Record<string, string> = {
  "feza-boys": "febo",
  "feza-girls": "fegi",
  "feza-primary": "fepri",
};

export async function GET(request: Request, { params }: { params: Promise<{ campus: string }> }) {
  const { campus } = await params;
  if (!campusSuffix[campus]) return NextResponse.json({ error: "Unknown campus." }, { status: 404 });
  const session = await getAdminSession(request);
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (session.role !== "super_admin" && session.electionCampusSlug !== campus) {
    return NextResponse.json({ error: "You cannot access another campus." }, { status: 403 });
  }

  const sql = getDb();
  const rows = await sql`
    SELECT e.id AS election_id,
      COUNT(vt.id)::int AS total,
      COUNT(vt.id) FILTER (WHERE vt.used_at IS NOT NULL)::int AS used
    FROM campuses c
    LEFT JOIN LATERAL (
      SELECT id FROM elections WHERE campus_id = c.id ORDER BY created_at DESC LIMIT 1
    ) e ON true
    LEFT JOIN voting_tokens vt ON vt.election_id = e.id
    WHERE c.slug = ${campus}
    GROUP BY e.id
  `;
  const row = rows[0];
  const total = Number(row?.total ?? 0);
  const used = Number(row?.used ?? 0);
  const result: Record<string, unknown> = {
    electionExists: Boolean(row?.election_id), total, used,
    available: Math.max(0, total - used), capacity: 600,
    canGenerate: session.role === "super_admin",
  };

  // Token values are returned only to an authenticated super admin.
  if (session.role === "super_admin" && row?.election_id) {
    const tokenRows = await sql`
      SELECT id, token_value, generated_at, used_at
      FROM voting_tokens
      WHERE election_id = ${row.election_id}
      ORDER BY generated_at ASC, id ASC
    `;
    result.tokens = tokenRows.map((token) => ({
      id: token.id,
      token: token.token_value ?? null,
      generatedAt: token.generated_at,
      used: token.used_at !== null,
      usedAt: token.used_at,
    }));
  }
  return NextResponse.json(result);
}
