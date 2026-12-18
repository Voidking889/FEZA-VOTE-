import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { ADMIN_SESSION_COOKIE, hashSessionToken, readCookie } from "@/lib/admin-auth";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(request: NextRequest) {
  const token = readCookie(request, ADMIN_SESSION_COOKIE);
  if (token) {
    const sql = getDb();
    await sql`UPDATE admin_sessions SET revoked_at = now() WHERE token_hash = ${hashSessionToken(token)} AND revoked_at IS NULL`;
  }
  const response = NextResponse.redirect(new URL("/admin/login", request.url), 303);
  response.cookies.set({ name: ADMIN_SESSION_COOKIE, value: "", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: 0 });
  return response;
}