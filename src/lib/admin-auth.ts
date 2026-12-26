import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { getDb } from "@/lib/db";
const scryptAsync = promisify(scrypt);
export const ADMIN_SESSION_COOKIE = "feza_admin_session";
export const ADMIN_SESSION_SECONDS = 60 * 60 * 8;
export type AdminSession = { id: string; email: string; role: "super_admin" | "election_admin"; electionId: string | null; electionCampusSlug: string | null };
export function hashSessionToken(token: string) { return createHash("sha256").update(token).digest("hex"); }
export async function hashPassword(password: string) { const salt = randomBytes(16).toString("hex"); const derived = (await scryptAsync(password, salt, 64)) as Buffer; return `scrypt$${salt}$${derived.toString("hex")}`; }
export async function verifyPassword(password: string, stored: string) { const [algorithm, salt, hash] = stored.split("$"); if (algorithm !== "scrypt" || !salt || !hash || !/^[a-f0-9]{128}$/i.test(hash)) return false; const expected = Buffer.from(hash, "hex"); const actual = (await scryptAsync(password, salt, expected.length)) as Buffer; return actual.length === expected.length && timingSafeEqual(actual, expected); }
export function readCookie(request: Request, name: string) { const header = request.headers.get("cookie") ?? ""; const entry = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`)); return entry ? decodeURIComponent(entry.slice(name.length + 1)) : null; }
export async function getAdminSession(request: Request): Promise<AdminSession | null> {
  const token = readCookie(request, ADMIN_SESSION_COOKIE); if (!token) return null;
  const sql = getDb();
  const rows = await sql<AdminSession[]>`SELECT a.id, a.email, a.role, a.election_id AS "electionId", c.slug AS "electionCampusSlug" FROM admin_sessions s JOIN admin_users a ON a.id = s.admin_id LEFT JOIN elections e ON e.id = a.election_id LEFT JOIN campuses c ON c.id = COALESCE(a.campus_id, e.campus_id) WHERE s.token_hash = ${hashSessionToken(token)} AND s.revoked_at IS NULL AND s.expires_at > now() AND a.is_active = true LIMIT 1`;
  return rows[0] ?? null;
}
export async function writeAdminAudit(adminId: string, electionId: string | null, event: string, request: Request) {
  const sql = getDb(); const userAgent = request.headers.get("user-agent")?.slice(0, 500) ?? null;
  await sql`INSERT INTO audit_logs (admin_id, election_id, actor_type, event, target_type, metadata) VALUES (${adminId}, ${electionId}, ${"admin"}, ${event}, ${"admin_session"}, ${JSON.stringify({ userAgent })}::jsonb)`;
}
export function isValidPassword(password: unknown): password is string { return typeof password === "string" && password.length >= 12 && password.length <= 200; }
