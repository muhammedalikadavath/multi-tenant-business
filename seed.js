import 'dotenv/config';
import pg from 'pg';
import argon2 from 'argon2';
const pool=new pg.Pool({connectionString:process.env.SEED_DATABASE_URL||'postgresql://postgres:postgres@localhost:5432/multitenant'});
const password=process.env.DEMO_PASSWORD||'DemoAccess2026!';
const hash=await argon2.hash(password,{type:argon2.argon2id});
const companies=[['Northstar Consulting','northstar'],['BluePeak Retail','bluepeak'],['Cedarline Services','cedarline']];
const client=await pool.connect();
try {
 await client.query('BEGIN');
 await client.query(`INSERT INTO users(name,email,password_hash,role) VALUES('Platform Administrator','platform@example.test',$1,'platform_admin') ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash`,[hash]);
 for(const [name,slug] of companies){
  const t=(await client.query('INSERT INTO tenants(name,slug) VALUES($1,$2) ON CONFLICT(slug) DO UPDATE SET name=excluded.name RETURNING id',[name,slug])).rows[0];
  const users=[['Administrator','tenant_admin'],['Manager','manager'],['Staff Member','staff']];
  let staffId;
  for(const [label,role] of users){
   const email=`${role}.${slug}@example.test`;
   const u=(await client.query('INSERT INTO users(tenant_id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5) ON CONFLICT(email) DO UPDATE SET password_hash=excluded.password_hash RETURNING id',[t.id,`${name} ${label}`,email,hash,role])).rows[0];
   if(role==='staff')staffId=u.id;
  }
  const existing=await client.query('SELECT count(*)::int AS count FROM customers WHERE tenant_id=$1',[t.id]);
  if(existing.rows[0].count===0){
    await client.query('INSERT INTO customers(tenant_id,name,email,phone,notes) VALUES($1,$2,$3,$4,$5)',[t.id,`${name} Client One`,`client@${slug}.example.test`,'000-100-200','Synthetic sample account']);
    await client.query('INSERT INTO customers(tenant_id,name,email,phone,notes) VALUES($1,$2,$3,$4,$5)',[t.id,`${name} Client Two`,`second@${slug}.example.test`,'000-300-400','Synthetic sample account']);
    await client.query('INSERT INTO employees(tenant_id,name,job_title,email) VALUES($1,$2,$3,$4)',[t.id,`${name} Analyst`,'Operations Analyst',`analyst@${slug}.example.test`]);
    await client.query('INSERT INTO tasks(tenant_id,title,description,status,assignee_id) VALUES($1,$2,$3,$4,$5)',[t.id,`Follow up ${name} customer`,'Synthetic demonstration task','todo',staffId]);
    await client.query('INSERT INTO documents(tenant_id,title,category,description) VALUES($1,$2,$3,$4)',[t.id,`${name} Policy Register`,'policy','Metadata only, no uploaded document contents']);
  }
 }
 await client.query('COMMIT');
 console.log('Three companies seeded. Password for all demo accounts: '+password);
 console.log('Example: tenant_admin.northstar@example.test');
} catch(e){await client.query('ROLLBACK');console.error(e);process.exitCode=1;}finally{client.release();await pool.end();}
