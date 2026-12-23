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
  if (!suffix) return NextResponse.json({ valid: false, message: "Unknown campus." }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ valid: false, message: "Enter your voting token." }, { status: 400 });
  }

  const suppliedToken =
    typeof body === "object" && body !== null && "token" in body && typeof body.token === "string"
      ? body.token.trim()
      : "";
  const expectedPattern = new RegExp(`^[A-Z0-9]{4}\\.${suffix}$`, "i");
  if (!expectedPattern.test(suppliedToken)) {
    return NextResponse.json({
      valid: false,
      message: `This campus requires a token in the format XXXX.${suffix}.`,
    }, { status: 400 });
  }

  const normalizedToken = `${suppliedToken.slice(0, 4).toUpperCase()}.${suffix}`;
  const tokenHash = createHash("sha256").update(normalizedToken).digest("hex");
  const sql = getDb();
  const rows = await sql`
    SELECT vt.id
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
    return NextResponse.json({
      valid: false,
      message: "That token is invalid, already used, or does not belong to an open election in this campus.",
    }, { status: 400 });
  }

  return NextResponse.json({
    valid: true,
    message: "Token verified for this campus. Your voting access is confirmed.",
  });
}
