import { sql } from "./db";
import { clientIpHash } from "./request";

export async function audit(actorId: string | null, action: string, entity?: string, entityId?: string, meta: object = {}) {
  let ip: string | null = null;
  try { ip = await clientIpHash(); } catch { /* outside a request */ }
  await sql`INSERT INTO audit_log (actor_id, action, entity, entity_id, meta, ip_hash)
            VALUES (${actorId}, ${action}, ${entity ?? null}, ${entityId ?? null}, ${sql.json(meta as any)}, ${ip})`;
}
