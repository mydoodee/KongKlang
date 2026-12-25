import { Pool } from "@neondatabase/serverless";
import { sql } from "drizzle-orm";
import { drizzle, type NeonDatabase } from "drizzle-orm/neon-serverless";
import * as schema from "@/db/schema";
import { getServerEnv } from "@/lib/env";

export type Database = NeonDatabase<typeof schema>;

declare global {
  var __kongklangPool: Pool | undefined;
  var __kongklangDb: Database | undefined;
}

export function getDb(): Database {
  if (globalThis.__kongklangDb) {
    return globalThis.__kongklangDb;
  }

  const env = getServerEnv();
  const pool =
    globalThis.__kongklangPool ??
    new Pool({
      connectionString: env.DATABASE_URL,
    });

  const db = drizzle(pool, { schema });

  if (process.env.NODE_ENV !== "production") {
    globalThis.__kongklangPool = pool;
    globalThis.__kongklangDb = db;
  }

  return db;
}

export async function checkDatabaseConnection(): Promise<{
  connected: boolean;
  latencyMs: number;
}> {
  const start = Date.now();
  try {
    const db = getDb();
    await db.execute(sql`SELECT 1`);
    return {
      connected: true,
      latencyMs: Date.now() - start,
    };
  } catch {
    return {
      connected: false,
      latencyMs: Date.now() - start,
    };
  }
}
