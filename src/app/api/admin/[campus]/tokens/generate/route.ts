import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getAdminSession, writeAdminAudit } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

const campusSuffix: Record<string, string> = {
  "feza-boys": "febo",
  "feza-girls": "fegi",
  "feza-primary": "fepri",
};
const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function createCode() {
  const bytes = randomBytes(4);
  let code = "";
  for (const byte of bytes) code += alphabet[byte % alphabet.length];
  return code;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ campus: string }> },
) {
  const { campus } = await params;
  const suffix = campusSuffix[campus];
  if (!suffix) return NextResponse.json({ error: "Unknown campus." }, { status: 404 });

  const session = await getAdminSession(request);
  if (!session) return NextResponse.json({ error: "Sign in required." }, { status: 401 });
  if (session.role !== "super_admin") {
    return NextResponse.json({ error: "Only the super admin can generate voting tokens." }, { status: 403 });
  }

  const sql = getDb();
  const generated = await sql.begin(async (tx) => {
    const elections = await tx`
      SELECT e.id
      FROM elections e
      JOIN campuses c ON c.id = e.campus_id
      WHERE c.slug = ${campus}
      ORDER BY e.created_at DESC
      LIMIT 1
      FOR UPDATE OF e
    `;
    const election = elections[0];
    if (!election) return { error: "Create an election for this campus before generating tokens." as const };

    const counts = await tx`
      SELECT COUNT(*)::int AS total
      FROM voting_tokens
      WHERE election_id = ${election.id}
    `;
    const remaining = Math.max(0, 600 - Number(counts[0]?.total ?? 0));
    if (remaining === 0) return { error: "This campus already has its full set of 600 tokens for this election." as const };

    const codes = new Set<string>();
    while (codes.size < remaining) codes.add(`${createCode()}.${suffix}`);
    const plainTokens = Array.from(codes);
    const hashes = plainTokens.map((token) => createHash("sha256").update(token).digest("hex"));

    await tx`
      INSERT INTO voting_tokens (election_id, campus_id, token_hash, token_suffix, generated_by)
      SELECT ${election.id}::uuid, c.id, h.token_hash, ${suffix}, ${session.id}::uuid
      FROM campuses c
      CROSS JOIN unnest(${hashes}::text[]) AS h(token_hash)
      WHERE c.slug = ${campus}
    `;

    return { tokens: plainTokens, total: Number(counts[0]?.total ?? 0) + plainTokens.length };
  });

  if ("error" in generated) return NextResponse.json({ error: generated.error }, { status: 409 });
  await writeAdminAudit(session.id, null, `voting_tokens_generated:${campus}:${generated.tokens.length}`, request);
  return NextResponse.json({
    message: `Generated ${generated.tokens.length} tokens. Save or print this list now; raw tokens are shown only once.`,
    tokens: generated.tokens,
    total: generated.total,
    capacity: 600,
  });
}
