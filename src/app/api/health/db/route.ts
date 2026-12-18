import { NextResponse } from "next/server";

import { getDb } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sql = getDb();
    await sql`SELECT 1`;

    return NextResponse.json({ database: "connected" }, { status: 200 });
  } catch {
    return NextResponse.json(
      { database: "unavailable" },
      { status: 503 },
    );
  }
}
