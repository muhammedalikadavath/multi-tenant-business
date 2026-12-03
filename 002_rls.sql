-- The API wraps every tenant operation in a transaction with SET LOCAL app.tenant_id.
-- App role is non-owner, no BYPASSRLS. A missing context fails closed.
CREATE POLICY tenant_employees ON employees USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE POLICY tenant_customers ON customers USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE POLICY tenant_tasks ON tasks USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE POLICY tenant_documents ON documents USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE POLICY tenant_users ON users USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
CREATE POLICY tenant_audit ON audit_logs USING (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid) WITH CHECK (tenant_id = nullif(current_setting('app.tenant_id',true),'')::uuid);
-- A separate login function is needed for looking up accounts across tenants without exposing users.
-- SECURITY DEFINER execution must have a restricted search_path and explicit grants.
CREATE OR REPLACE FUNCTION public.login_user_lookup(p_email text)
RETURNS TABLE(id uuid,tenant_id uuid,name text,email text,password_hash text,role text,active boolean,tenant_active boolean)
LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT u.id,u.tenant_id,u.name,u.email,u.password_hash,u.role,u.active,
 COALESCE(t.active,true) FROM public.users u LEFT JOIN public.tenants t ON t.id=u.tenant_id
 WHERE lower(u.email)=lower(p_email) LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.login_user_lookup(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.login_user_lookup(text) TO app_user;
-- Authenticated session lookup likewise avoids broad direct select privileges.
CREATE OR REPLACE FUNCTION public.session_user_lookup(p_hash text)
RETURNS TABLE(id uuid,tenant_id uuid,name text,email text,role text,active boolean,tenant_active boolean)
LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT u.id,u.tenant_id,u.name,u.email,u.role,u.active,COALESCE(t.active,true)
 FROM public.sessions s JOIN public.users u ON u.id=s.user_id
 LEFT JOIN public.tenants t ON t.id=u.tenant_id
 WHERE s.token_hash=p_hash AND s.expires_at>now() LIMIT 1
$$;
REVOKE ALL ON FUNCTION public.session_user_lookup(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.session_user_lookup(text) TO app_user;
-- Tenant administrator creation restricted to application-enforced permissions.
CREATE OR REPLACE FUNCTION public.create_tenant_with_admin(p_name text,p_slug text,p_admin_name text,p_admin_email text,p_hash text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE v_id uuid;
BEGIN
 INSERT INTO public.tenants(name,slug) VALUES (p_name,p_slug) RETURNING id INTO v_id;
 INSERT INTO public.users(tenant_id,name,email,password_hash,role) VALUES (v_id,p_admin_name,lower(p_admin_email),p_hash,'tenant_admin');
 RETURN v_id;
END $$;
REVOKE ALL ON FUNCTION public.create_tenant_with_admin(text,text,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_tenant_with_admin(text,text,text,text,text) TO app_user;
