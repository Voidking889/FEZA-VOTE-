import "server-only";

import postgres from "postgres";

/**
 * Shared PostgreSQL client for server-side FEZA-VOTE code.
 * DATABASE_URL must be the Neon pooled connection string.
 *
 * Initialise lazily: Next.js imports route modules while collecting build
 * metadata, and the database connection is only needed when a request runs.
 */
const globalForPostgres = globalThis as typeof globalThis & {
  fezaVoteSql?: ReturnType<typeof postgres>;
};

export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL is not configured. Set it in the Vercel environment variables.");
  }

  if (!globalForPostgres.fezaVoteSql) {
    globalForPostgres.fezaVoteSql = postgres(connectionString, {
      max: 1,
      idle_timeout: 20,
      connect_timeout: 10,
      prepare: false,
      ssl: "require",
    });
  }

  return globalForPostgres.fezaVoteSql;
}
