import pg from 'pg';
import 'dotenv/config';
const { Pool } = pg;
export const pool = new Pool({connectionString: process.env.DATABASE_URL, max: 12});
// Binding tenant context on one connection + transaction prevents connection pool bleed.
export async function tenantQuery(tenantId, callback) {
  if (!tenantId) throw new Error('Missing server-verified tenant');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.tenant_id',$1,true)",[tenantId]);
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch(error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { client.release(); }
}
export async function audit(client, actor, action, resource, resourceId, outcome) {
  await client.query('INSERT INTO audit_logs(tenant_id,actor_id,action,resource,resource_id,outcome) VALUES($1,$2,$3,$4,$5,$6)',
    [actor.tenant_id,actor.id,action,resource,resourceId??null,outcome]);
}
