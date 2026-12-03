-- Execute as postgres administrator after 001_schema.sql, BEFORE 002_rls.sql.
DO $$ BEGIN CREATE ROLE app_user LOGIN PASSWORD 'local_dev_change_me'; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
GRANT CONNECT ON DATABASE multitenant TO app_user;
GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT,INSERT,UPDATE,DELETE ON employees,customers,tasks,documents,users,audit_logs,sessions TO app_user;
GRANT SELECT,INSERT,UPDATE,DELETE ON tenants TO app_user;
GRANT USAGE,SELECT ON SEQUENCE audit_logs_id_seq TO app_user;
-- Platform admin endpoints operate on tenants only. Client tenant context is never trusted.
