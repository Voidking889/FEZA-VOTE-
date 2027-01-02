import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const campusSuffix: Record<string, string> = {
  "feza-boys": "febo",
  "feza-girls": "fegi",
  "feza-primary": "fepri",
};

export async function POST(
  request: Request,
  { params }: { params: Promise<{ campus: string }> },
) {
  const { campus } = await params;
  const suffix = campusSuffix[campus];
  if (!suffix) return NextResponse.json({ valid: false, message: "Invalid or used token" }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ valid: false, message: "Invalid or used token" }, { status: 400 });
  }

  const suppliedToken =
    typeof body === "object" && body !== null && "token" in body && typeof body.token === "string"
      ? body.token.trim()
      : "";
  const expectedPattern = new RegExp(`^[A-Z0-9]{4}\\.${suffix}$`, "i");
  if (!expectedPattern.test(suppliedToken)) {
    return NextResponse.json({ valid: false, message: "Invalid or used token" }, { status: 400 });
  }

  const normalizedToken = `${suppliedToken.slice(0, 4).toUpperCase()}.${suffix}`;
  const tokenHash = createHash("sha256").update(normalizedToken).digest("hex");
  const sql = getDb();
  const rows = await sql`
    SELECT vt.id AS token_id, e.id AS election_id
    FROM voting_tokens vt
    JOIN elections e ON e.id = vt.election_id
    JOIN campuses c ON c.id = vt.campus_id
    WHERE c.slug = ${campus}
      AND e.status = 'open'
      AND vt.token_hash = ${tokenHash}
      AND vt.used_at IS NULL
    ORDER BY e.created_at DESC
    LIMIT 1
  `;

  if (!rows[0]) {
    return NextResponse.json({ valid: false, message: "Invalid or used token" }, { status: 400 });
  }

  const positionRows = await sql`
    SELECT p.id, p.title, p.display_order
    FROM positions p
    WHERE p.election_id = ${rows[0].election_id}
      AND EXISTS (
        SELECT 1 FROM candidates c
        WHERE c.election_id = p.election_id
          AND c.position_id = p.id
          AND c.status = 'approved'
          AND c.withdrawn_at IS NULL
      )
    ORDER BY p.display_order, p.created_at
  `;
  const positions = [];
  for (const position of positionRows) {
    const candidates = await sql`
      SELECT id, full_name, photo_url, slogan
      FROM candidates
      WHERE election_id = ${rows[0].election_id}
        AND position_id = ${position.id}
        AND status = 'approved'
        AND withdrawn_at IS NULL
      ORDER BY full_name
    `;
    positions.push({ id: position.id, title: position.title, candidates });
  }

  return NextResponse.json({
    valid: true,
    message: "Token verified.",
    positions,
  });
}
