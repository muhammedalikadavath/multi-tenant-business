# TenantGuard — Secure Multi-Tenant Business Management Platform

MSc Information Technology development project: **Development of a Secure Multi-Tenant Business Management Platform with Role-Based Access Control**. Student prototype with three synthetic business tenants, a React client, Express backend and PostgreSQL database. This is source code, **not a deployed production service**.

## Features

- Four separate roles: platform administrator, tenant administrator, manager and staff.
- Platform admin may create companies but does **not** gain cross-company record access.
- Tenant administrator manages own company accounts, employees, customers, tasks, document metadata and audit entries.
- Managers operate within their tenant using narrower permissions; staff may see only their assigned tasks and modify assigned task status.
- Credentials stored as Argon2id password hashes; random opaque cookie session tokens are hashed in the database.
- Server-derived tenant identity, express middleware RBAC, explicit tenant-scoped SQL and PostgreSQL RLS as a second security control.
- Inactive account/tenant checks, session expiry, role-change session invalidation and local audit trail.
- No real files uploaded, no actual business information, no payments, no external integrations.

## Prerequisites

- Node.js 20 or newer and npm, Docker Engine and Docker Compose (or compatible PostgreSQL 16 server).
- Free ports 5173, 4000 and 5432.

## Development setup

1. Copy `backend/.env.example` to `backend/.env`. For a locally isolated demo, sample database passwords can stay as shown; **change all credentials before any shared deployment**.
2. Run `docker compose up -d db` in the project root. Fresh database initialization automatically executes schema, app role and RLS policies in that order.
3. Run `cd backend && npm install && npm run seed && npm run dev`.
4. In a second terminal: `cd frontend && npm install && npm run dev`.
5. Visit `http://localhost:5173` and sign in using a demo account below.

**Important:** On an existing database volume, Docker initialization scripts do not run again. To reset **only disposable demo data**, use `docker compose down -v` followed by `docker compose up -d db`. This deletes the local volume.

## Synthetic demonstration identities

**Password for all seed accounts:** `DemoAccess2026!` (configurable with `DEMO_PASSWORD` when seeding).

| Account | Email | Tenant |
|---|---|---|
| Platform admin | platform@example.test | Platform only |
| Tenant admin | tenant_admin.northstar@example.test | Northstar Consulting |
| Manager | manager.northstar@example.test | Northstar Consulting |
| Staff | staff.northstar@example.test | Northstar Consulting |
| Tenant admin | tenant_admin.bluepeak@example.test | BluePeak Retail |
| Manager | manager.bluepeak@example.test | BluePeak Retail |
| Staff | staff.bluepeak@example.test | BluePeak Retail |
| Tenant admin | tenant_admin.cedarline@example.test | Cedarline Services |
| Manager | manager.cedarline@example.test | Cedarline Services |
| Staff | staff.cedarline@example.test | Cedarline Services |

All email addresses are synthetic reserved `.test` addresses. **Do not reuse these accounts in production.**

## Backend testing

```
cd backend
npm test
```

Tests use built-in `node:test` and don't need a database connection. They exercise pure RBAC/tenant decisions and basic project security-structure assertions. For full integration validation, start PostgreSQL and the API, then follow `docs/TEST_PLAN.md`, which describes real cross-tenant requests. A passing static/unit suite is **not** a completed database penetration test.

## Technical design

`frontend/src/main.jsx` → `backend/src/server.js` → `backend/src/db.js` → PostgreSQL.

- Database DDL: `db/001_schema.sql`
- Database role: `db/003_roles.sql`
- RLS: `db/002_rls.sql`
- Security policy: `backend/src/policy.js`
- Synthetic seed: `backend/src/seed.js`
- Research evaluation plan: `docs/TEST_PLAN.md`
- Dissertation image guidance: `docs/CHAPTER4_EVIDENCE.md`

## API overview

| Path | Methods | Typical access |
|---|---|---|
| `/api/health` | GET | Public |
| `/api/auth/login` | POST | Public, rate-limited |
| `/api/auth/me`, `/api/auth/logout` | GET, POST | Signed in |
| `/api/platform/tenants` | GET, POST | Platform admin only |
| `/api/tenant` | GET | Tenant roles |
| `/api/users`, `/api/users/:id/role` | GET, POST, PATCH | Tenant role dependent |
| `/api/employees` | GET, POST, PUT, DELETE | Tenant role dependent |
| `/api/customers` | GET, POST, PUT, DELETE | Tenant role dependent |
| `/api/tasks` | GET, POST, PUT, DELETE | Tenant role dependent |
| `/api/documents` | GET, POST, PUT, DELETE | Tenant role dependent; metadata only |
| `/api/audit` | GET | Tenant admin only |

## Limits and deployment concerns

This is an educational prototype, not a security certification. Before public use: add secure deployment reverse proxy with HTTPS, managed secret storage, proper database backups, account recovery, observability, security review, load testing, session retention jobs, deployment configuration, accessibility assessment and comprehensive end-to-end and integration tests. The API is intentionally limited to simple company operations. There is no real upload/download support; documents are **metadata only**.

The project was authored in an environment without access to the npm registry, Docker or PostgreSQL. Automated Node built-in tests were executed on available source code; the full React/Express/PostgreSQL stack must be installed and integration-tested on a suitable development machine. Screenshots in `screenshots/` are **illustrative UI previews**, not authenticated evidence of a running deployment.
