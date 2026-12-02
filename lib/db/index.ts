import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

declare global {
  var __kflorePool: Pool | undefined;
}

const pool =
  global.__kflorePool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    // Timestamps are stored without a timezone. The app always writes UTC, so database defaults
    // (created_at = now()) must be UTC too, whatever timezone the Postgres server itself is set to.
    options: "-c timezone=UTC",
  });

if (process.env.NODE_ENV !== "production") {
  global.__kflorePool = pool;
}

export const db = drizzle(pool, { schema });
