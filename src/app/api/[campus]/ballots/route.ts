import { createHash, randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const campusSuffix: Record<string, string> = {
  "feza-boys": "febo",
  "feza-girls": "fegi",
  "feza-primary": "fepri",
};

type Selection = { positionId: string; candidateId: string };

export async function POST(
  request: Request,
  { params }: { params: Promise<{ campus: string }> },
) {
  const { campus } = await params;
  const suffix = campusSuffix[campus];
  if (!suffix) return NextResponse.json({ error: "Campus not found." }, { status: 404 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid ballot." }, { status: 400 });
  }

  const data = body as { token?: unknown; selections?: unknown };
  const suppliedToken = typeof data.token === "string" ? data.token.trim() : "";
  const expectedPattern = new RegExp(`^[A-Z0-9]{4}\\.${suffix}$`, "i");
  if (!expectedPattern.test(suppliedToken) || !Array.isArray(data.selections)) {
    return NextResponse.json({ error: "Invalid or used token" }, { status: 400 });
  }
  const selections = data.selections as Selection[];
  if (
    selections.length < 1 ||
    selections.length > 30 ||
    selections.some((item) =>
      !item ||
      typeof item.positionId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(item.positionId) ||
      typeof item.candidateId !== "string" ||
      !/^[0-9a-f-]{36}$/i.test(item.candidateId)
    ) ||
    new Set(selections.map((item) => item.positionId)).size !== selections.length
  ) {
    return NextResponse.json({ error: "Choose exactly one candidate for each available position." }, { status: 400 });
  }

  const normalizedToken = `${suppliedToken.slice(0, 4).toUpperCase()}.${suffix}`;
  const tokenHash = createHash("sha256").update(normalizedToken).digest("hex");
  const sql = getDb();

  try {
    const result = await sql.begin(async (tx) => {
      const tokenRows = await tx`
        SELECT vt.id AS token_id, vt.election_id, e.status
        FROM voting_tokens vt
        JOIN elections e ON e.id = vt.election_id
        JOIN campuses c ON c.id = vt.campus_id
        WHERE c.slug = ${campus}
          AND vt.token_hash = ${tokenHash}
        FOR UPDATE OF vt
      `;
      const token = tokenRows[0];
      if (!token || token.status !== "open") return { error: "INVALID_OR_USED_TOKEN" as const };

      const expectedPositions = await tx`
        SELECT p.id
        FROM positions p
        WHERE p.election_id = ${token.election_id}
          AND EXISTS (
            SELECT 1 FROM candidates c
            WHERE c.election_id = p.election_id
              AND c.position_id = p.id
              AND c.status = 'approved'
              AND c.withdrawn_at IS NULL
          )
      `;
      const expectedIds = new Set(expectedPositions.map((row) => String(row.id)));
      if (
        expectedIds.size !== selections.length ||
        selections.some((selection) => !expectedIds.has(selection.positionId))
      ) {
        return { error: "Please select one candidate for every position before submitting." as const };
      }

      const ballotRows = await tx`
        INSERT INTO ballots (election_id, receipt_hash)
        VALUES (${token.election_id}, ${createHash("sha256").update(randomBytes(32)).digest("hex")})
        RETURNING id
      `;
      const ballotId = ballotRows[0].id;

      for (const selection of selections) {
        const candidateRows = await tx`
          SELECT id FROM candidates
          WHERE id = ${selection.candidateId}
            AND election_id = ${token.election_id}
            AND position_id = ${selection.positionId}
            AND status = 'approved'
            AND withdrawn_at IS NULL
          LIMIT 1
        `;
        if (!candidateRows[0]) throw new Error("INVALID_CANDIDATE");
        await tx`
          INSERT INTO votes (election_id, ballot_id, position_id, candidate_id, is_abstain)
          VALUES (${token.election_id}, ${ballotId}, ${selection.positionId}, ${selection.candidateId}, false)
        `;
      }

      const consumed = await tx`
        UPDATE voting_tokens
        SET used_at = now()
        WHERE id = ${token.token_id} AND used_at IS NULL
        RETURNING id
      `;
      if (!consumed[0]) return { error: "INVALID_OR_USED_TOKEN" as const };
      return { success: true as const };
    });

    if ("error" in result) {
      const status = result.error === "INVALID_OR_USED_TOKEN" ? 409 : 400;
      return NextResponse.json({ error: result.error }, { status });
    }
    return NextResponse.json({ success: true, message: "Your ballot has been recorded. Thank you for voting." });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_CANDIDATE") {
      return NextResponse.json({ error: "A selected candidate is no longer available. Please validate your token again." }, { status: 409 });
    }
    return NextResponse.json({ error: "Your ballot could not be recorded. Please try again." }, { status: 500 });
  }
}
