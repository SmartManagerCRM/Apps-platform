import { sql } from "./db";

/** Fixed-window limiter stored in Postgres (works across multiple instances). Returns true when allowed. */
export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<boolean> {
  const [row] = await sql`
    INSERT INTO rate_limits (key, window_start, hits)
    VALUES (${key}, to_timestamp(floor(extract(epoch from now()) / ${windowSeconds}) * ${windowSeconds}), 1)
    ON CONFLICT (key, window_start) DO UPDATE SET hits = rate_limits.hits + 1
    RETURNING hits`;
  if (Math.random() < 0.01) void sql`DELETE FROM rate_limits WHERE window_start < now() - interval '1 day'`.catch(() => {});
  return row.hits <= limit;
}
