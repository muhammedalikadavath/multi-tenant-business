import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import argon2 from 'argon2';
import crypto from 'node:crypto';
import {z} from 'zod';
import {pool,tenantQuery,audit} from './db.js';
import {can,mayUpdateTask,redactUser} from './policy.js';

export const app=express();
app.disable('x-powered-by');
app.use(helmet());
app.use(express.json({limit:'100kb'}));
app.use(cookieParser());
app.use(cors({origin:process.env.FRONTEND_ORIGIN||'http://localhost:5173',credentials:true}));
const COOKIE='sbmp_session';
const cookieOptions={httpOnly:true,sameSite:'strict',secure:process.env.COOKIE_SECURE==='true',path:'/'};
const sha=v=>crypto.createHash('sha256').update(v).digest('hex');
const httpError=(status,message)=>Object.assign(new Error(message),{status});
const catchAsync=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const parsed=(schema,data)=>{const r=schema.safeParse(data);if(!r.success)throw httpError(400,r.error.issues.map(i=>`${i.path.join('.')}: ${i.message}`).join('; '));return r.data;};
const reqBody=z.object({name:z.string().trim().min(2).max(120)});
const email=z.string().trim().email().max(250);
const text=z.string().trim().max(1000);
const uuid=z.string().uuid();

// SameSite strict is supplemented by Origin validation for state-changing browser requests.
app.use((req,res,next)=>{
 if(['POST','PUT','PATCH','DELETE'].includes(req.method)) {
   const origin=req.headers.origin;
   if(origin && origin!==(process.env.FRONTEND_ORIGIN||'http://localhost:5173')) return res.status(403).json({error:'Untrusted origin'});
 }
 next();
});
app.get('/api/health',(_req,res)=>res.json({status:'ok',service:'secure-multitenant-platform'}));
const loginLimit=rateLimit({windowMs:15*60*1000,limit:20,standardHeaders:'draft-7',legacyHeaders:false});
app.post('/api/auth/login',loginLimit,catchAsync(async(req,res)=>{
 const {userEmail,password}=parsed(z.object({userEmail:email,password:z.string().min(1).max(512)}),req.body);
 const result=await pool.query('SELECT * FROM login_user_lookup($1)',[userEmail]);
 const u=result.rows[0];
 if(!u || !u.active || !u.tenant_active || !(await argon2.verify(u.password_hash,password))) {
    return res.status(401).json({error:'Invalid credentials'});
 }
 const token=crypto.randomBytes(32).toString('hex');
 await pool.query("INSERT INTO sessions(token_hash,user_id,expires_at) VALUES($1,$2,now()+interval '8 hours')",[sha(token),u.id]);
 res.cookie(COOKIE,token,{...cookieOptions,maxAge:8*60*60*1000});
 res.json({user:redactUser(u)});
}));
async function authenticate(req,res,next) {
 try {
  const token=req.cookies[COOKIE]; if(!token||!/^[a-f0-9]{64}$/.test(token))return res.status(401).json({error:'Authentication required'});
  const {rows}=await pool.query('SELECT * FROM session_user_lookup($1)',[sha(token)]);
  if(!rows[0]||!rows[0].active||!rows[0].tenant_active)return res.status(401).json({error:'Session expired or revoked'});
  req.user=rows[0];req.sessionHash=sha(token); next();
 } catch(error) {next(error);}
}
app.use('/api', (req,res,next)=>['/health','/auth/login'].includes(req.path)?next():authenticate(req,res,next));
app.get('/api/auth/me',(req,res)=>res.json({user:redactUser(req.user)}));
app.post('/api/auth/logout',catchAsync(async(req,res)=>{
 await pool.query('DELETE FROM sessions WHERE token_hash=$1',[req.sessionHash]);
 res.clearCookie(COOKIE,cookieOptions);res.json({ok:true});
}));
const allow=(permission)=>(req,res,next)=>can(req.user.role,permission)?next():res.status(403).json({error:'Permission denied'});
const requireTenant=(req,res,next)=>req.user.tenant_id?next():res.status(403).json({error:'Tenant context required'});
app.get('/api/platform/tenants',allow('platform.tenants.read'),catchAsync(async(_req,res)=>{
 const {rows}=await pool.query('SELECT id,name,slug,active,created_at FROM tenants ORDER BY name');res.json({items:rows});
}));
app.post('/api/platform/tenants',allow('platform.tenants.create'),catchAsync(async(req,res)=>{
 const d=parsed(z.object({name:z.string().trim().min(2).max(120),slug:z.string().regex(/^[a-z0-9-]{3,50}$/),adminName:z.string().trim().min(2).max(120),adminEmail:email,adminPassword:z.string().min(12).max(128)}),req.body);
 const hash=await argon2.hash(d.adminPassword,{type:argon2.argon2id});
 const {rows}=await pool.query('SELECT create_tenant_with_admin($1,$2,$3,$4,$5) AS id',[d.name,d.slug,d.adminName,d.adminEmail,hash]);
 res.status(201).json({id:rows[0].id,name:d.name,slug:d.slug});
}));
app.get('/api/tenant',requireTenant,allow('tenant.read'),catchAsync(async(req,res)=>{
 const {rows}=await pool.query('SELECT id,name,slug,active FROM tenants WHERE id=$1',[req.user.tenant_id]);res.json({item:rows[0]});
}));

// Generic tenant-scoped resource handler. Table/column names come only from fixed server definitions.
const resources={
 employees:{cols:['name','job_title','email'],schema:z.object({name:z.string().trim().min(2).max(120),job_title:z.string().max(120).default(''),email:z.union([email,z.literal('')]).default('')})},
 customers:{cols:['name','email','phone','notes'],schema:z.object({name:z.string().trim().min(2).max(120),email:z.union([email,z.literal('')]).default(''),phone:z.string().max(60).default(''),notes:text.default('')})},
 documents:{cols:['title','category','description'],schema:z.object({title:z.string().trim().min(2).max(200),category:z.string().max(80).default('general'),description:text.default('')})}
};
for(const [resource,config] of Object.entries(resources)) {
 const path='/api/'+resource;
 app.get(path,requireTenant,allow(`${resource}.read`),catchAsync(async(req,res)=>{
  const {rows}=await tenantQuery(req.user.tenant_id,c=>c.query(`SELECT * FROM ${resource} WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 250`,[req.user.tenant_id]));
  res.json({items:rows});
 }));
 app.post(path,requireTenant,allow(`${resource}.create`),catchAsync(async(req,res)=>{
  const d=parsed(config.schema,req.body);const values=config.cols.map(k=>d[k]);
  const fields=config.cols.join(',');const places=config.cols.map((_,i)=>`$${i+2}`).join(',');
  const item=await tenantQuery(req.user.tenant_id,async c=>{
   const {rows}=await c.query(`INSERT INTO ${resource}(tenant_id,${fields}) VALUES($1,${places}) RETURNING *`,[req.user.tenant_id,...values]);
   await audit(c,req.user,'create',resource,rows[0].id,'success');return rows[0];
  });res.status(201).json({item});
 }));
 app.put(path+'/:id',requireTenant,allow(`${resource}.update`),catchAsync(async(req,res)=>{
  const id=parsed(uuid,req.params.id);const d=parsed(config.schema,req.body);
  const assignments=config.cols.map((k,i)=>`${k}=$${i+3}`).join(',');
  const item=await tenantQuery(req.user.tenant_id,async c=>{
   const {rows}=await c.query(`UPDATE ${resource} SET ${assignments} WHERE id=$1 AND tenant_id=$2 RETURNING *`,[id,req.user.tenant_id,...config.cols.map(k=>d[k])]);
   if(rows[0])await audit(c,req.user,'update',resource,id,'success');return rows[0];
  });if(!item)throw httpError(404,'Record not found');res.json({item});
 }));
 app.delete(path+'/:id',requireTenant,allow(`${resource}.delete`),catchAsync(async(req,res)=>{
  const id=parsed(uuid,req.params.id);
  const ok=await tenantQuery(req.user.tenant_id,async c=>{
   const result=await c.query(`DELETE FROM ${resource} WHERE id=$1 AND tenant_id=$2`,[id,req.user.tenant_id]);
   if(result.rowCount)await audit(c,req.user,'delete',resource,id,'success');return result.rowCount>0;
  });if(!ok)throw httpError(404,'Record not found');res.json({ok:true});
 }));
}

const taskSchema=z.object({title:z.string().trim().min(2).max(200),description:text.default(''),status:z.enum(['todo','in_progress','done']).default('todo'),assignee_id:uuid.nullable().default(null)});
app.get('/api/tasks',requireTenant,allow('tasks.read'),catchAsync(async(req,res)=>{
 const {rows}=await tenantQuery(req.user.tenant_id,c=>c.query('SELECT * FROM tasks WHERE tenant_id=$1 AND ($2::boolean OR assignee_id=$3) ORDER BY created_at DESC LIMIT 250',[req.user.tenant_id,req.user.role!=='staff',req.user.id]));
 res.json({items:rows});
}));
app.post('/api/tasks',requireTenant,allow('tasks.create'),catchAsync(async(req,res)=>{
 const d=parsed(taskSchema,req.body);
 const item=await tenantQuery(req.user.tenant_id,async c=>{
 const {rows}=await c.query('INSERT INTO tasks(tenant_id,title,description,status,assignee_id) VALUES($1,$2,$3,$4,$5) RETURNING *',[req.user.tenant_id,d.title,d.description,d.status,d.assignee_id]);
 await audit(c,req.user,'create','tasks',rows[0].id,'success');return rows[0];
 });res.status(201).json({item});
}));
app.put('/api/tasks/:id',requireTenant,catchAsync(async(req,res)=>{
 if(!can(req.user.role,'tasks.update')&&!can(req.user.role,'tasks.update_assigned'))throw httpError(403,'Permission denied');
 const id=parsed(uuid,req.params.id);
 const item=await tenantQuery(req.user.tenant_id,async c=>{
  const r=await c.query('SELECT * FROM tasks WHERE tenant_id=$1 AND id=$2 FOR UPDATE',[req.user.tenant_id,id]);
  if(!r.rows[0])throw httpError(404,'Task not found');
  if(!mayUpdateTask(req.user,r.rows[0]))throw httpError(403,'Permission denied');
  const d=req.user.role==='staff'?parsed(z.object({status:z.enum(['todo','in_progress','done'])}),req.body):parsed(taskSchema,req.body);
  const q=req.user.role==='staff' ? ['UPDATE tasks SET status=$3 WHERE id=$1 AND tenant_id=$2 RETURNING *',[id,req.user.tenant_id,d.status]] : ['UPDATE tasks SET title=$3,description=$4,status=$5,assignee_id=$6 WHERE id=$1 AND tenant_id=$2 RETURNING *',[id,req.user.tenant_id,d.title,d.description,d.status,d.assignee_id]];
  const result=await c.query(...q);await audit(c,req.user,'update','tasks',id,'success');return result.rows[0];
 });res.json({item});
}));
app.delete('/api/tasks/:id',requireTenant,allow('tasks.delete'),catchAsync(async(req,res)=>{
 const id=parsed(uuid,req.params.id);
 const deleted=await tenantQuery(req.user.tenant_id,async c=>{const r=await c.query('DELETE FROM tasks WHERE tenant_id=$1 AND id=$2',[req.user.tenant_id,id]);if(r.rowCount)await audit(c,req.user,'delete','tasks',id,'success');return r.rowCount;});
 if(!deleted)throw httpError(404,'Task not found');res.json({ok:true});
}));
app.get('/api/users',requireTenant,allow('users.read'),catchAsync(async(req,res)=>{
 const {rows}=await tenantQuery(req.user.tenant_id,c=>c.query('SELECT id,tenant_id,name,email,role,active,created_at FROM users WHERE tenant_id=$1 ORDER BY name',[req.user.tenant_id]));res.json({items:rows});
}));
app.post('/api/users',requireTenant,allow('users.create'),catchAsync(async(req,res)=>{
 const d=parsed(z.object({name:z.string().trim().min(2).max(120),email,password:z.string().min(12).max(128),role:z.enum(['tenant_admin','manager','staff'])}),req.body);
 const hash=await argon2.hash(d.password,{type:argon2.argon2id});
 const item=await tenantQuery(req.user.tenant_id,async c=>{
 const {rows}=await c.query('INSERT INTO users(tenant_id,name,email,password_hash,role) VALUES($1,$2,$3,$4,$5) RETURNING id,tenant_id,name,email,role,active',[req.user.tenant_id,d.name,d.email,hash,d.role]);
 await audit(c,req.user,'create','users',rows[0].id,'success');return rows[0];});res.status(201).json({item});
}));
app.patch('/api/users/:id/role',requireTenant,allow('users.update'),catchAsync(async(req,res)=>{
 const id=parsed(uuid,req.params.id);const {role}=parsed(z.object({role:z.enum(['tenant_admin','manager','staff'])}),req.body);
 if(String(id)===String(req.user.id))throw httpError(400,'Cannot change own role');
 const item=await tenantQuery(req.user.tenant_id,async c=>{
 const {rows}=await c.query('UPDATE users SET role=$3 WHERE tenant_id=$1 AND id=$2 RETURNING id,tenant_id,name,email,role,active',[req.user.tenant_id,id,role]);
 if(rows[0]){await c.query('DELETE FROM sessions WHERE user_id=$1',[id]);await audit(c,req.user,'update_role','users',id,'success');}return rows[0];});
 if(!item)throw httpError(404,'User not found');res.json({item});
}));
app.get('/api/audit',requireTenant,allow('audit.read'),catchAsync(async(req,res)=>{
 const {rows}=await tenantQuery(req.user.tenant_id,c=>c.query('SELECT id,actor_id,action,resource,resource_id,outcome,created_at FROM audit_logs WHERE tenant_id=$1 ORDER BY created_at DESC LIMIT 100',[req.user.tenant_id]));res.json({items:rows});
}));
app.use((err,req,res,_next)=>{
 if(err.code==='23505')return res.status(409).json({error:'Duplicate record'});
 if(err.code==='23503')return res.status(400).json({error:'Referenced record does not belong to this tenant or does not exist'});
 if(err.code==='23514'||err.code==='22P02')return res.status(400).json({error:'Invalid data'});
 console.error(err);res.status(err.status||500).json({error:err.status?err.message:'Internal server error'});
});
if(process.argv[1]&&import.meta.url===new URL('file://'+process.argv[1]).href){
 const port=Number(process.env.PORT||4000);app.listen(port,()=>console.log(`API listening on http://localhost:${port}`));
}
