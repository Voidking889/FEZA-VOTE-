import "server-only";

import postgres from "postgres";

/**
 * Shared PostgreSQL client for server-side FEZA-VOTE code.
 *
 * DATABASE_URL must be the Neon pooled connection string.
 * Keep this module out of Client Components and never expose query results
 * containing voter identity or ballot data to public endpoints.
 */
const connectionString = process.env.DATABASE_URL;

if (!connectionString && process.env.NODE_ENV === "production") {
  throw new Error("DATABASE_URL is not configured.");
}

const globalForPostgres = globalThis as typeof globalThis & {
  fezaVoteSql?: ReturnType<typeof postgres>;
};

export const db =
  globalForPostgres.fezaVoteSql ??
  (connectionString
    ? postgres(connectionString, {
        max: 1,
        idle_timeout: 20,
        connect_timeout: 10,
        prepare: false,
        ssl: "require",
      })
    : null);

if (process.env.NODE_ENV !== "production" && db) {
  globalForPostgres.fezaVoteSql = db;
}

/**
 * Use this guard in server-side data-access functions so missing configuration
 * produces a clear error instead of a null-reference failure.
 */
export function getDb() {
  if (!db) {
    throw new Error("Database is not configured. Set DATABASE_URL.");
  }

  return db;
}
