import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../src/server.js',import.meta.url),'utf8');
const schema=readFileSync(new URL('../../db/001_schema.sql',import.meta.url),'utf8');
const rls=readFileSync(new URL('../../db/002_rls.sql',import.meta.url),'utf8');
test('server performs trusted cookie session lookup',()=>{assert.match(src,/httpOnly:true/);assert.match(src,/session_user_lookup/)});
test('tenant queries always set local connection context',()=>{const db=readFileSync(new URL('../src/db.js',import.meta.url),'utf8');assert.match(db,/BEGIN/);assert.match(db,/set_config\('app.tenant_id'/);assert.match(db,/COMMIT/);assert.match(db,/ROLLBACK/)});
test('row level security enabled on all owned resources',()=>{for(const table of ['users','customers','employees','tasks','documents','audit_logs']){assert.match(schema,new RegExp(`ALTER TABLE ${table} FORCE ROW LEVEL SECURITY`));assert.match(rls,new RegExp(`CREATE POLICY tenant_${table==='audit_logs'?'audit':table}`))}});
test('cross-tenant identifier included in update and delete queries',()=>{assert.match(src,/WHERE id=\$1 AND tenant_id=\$2/);assert.match(src,/WHERE tenant_id=\$1 AND id=\$2/)});
