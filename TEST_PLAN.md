# Reproducible evaluation protocol

## Environment details to record

Node version, npm version, PostgreSQL version, OS, installed package versions, Git commit, test timestamp, seed account identifier and applicable tenant. Never include raw passwords or live session tokens in published evidence.

## Authentication and RBAC

| ID | Actor | Attempt | Expected |
|---|---|---|---|
| AUTH-01 | Anonymous | GET /api/customers | HTTP 401 |
| AUTH-02 | Invalid password | POST /api/auth/login | HTTP 401 |
| RBAC-01 | Platform admin | GET /api/customers | HTTP 403 |
| RBAC-02 | Staff | POST /api/users | HTTP 403 |
| RBAC-03 | Staff | POST /api/customers | HTTP 403 |
| RBAC-04 | Tenant admin | POST /api/customers valid data | HTTP 201 |
| RBAC-05 | Tenant admin | PATCH own role | HTTP 400 |
| RBAC-06 | Staff | PUT assigned task status | HTTP 200 |
| RBAC-07 | Staff | PUT task assigned to other staff | HTTP 403 |

## Tenant isolation

| ID | Actor | Attempt | Expected |
|---|---|---|---|
| TISO-01 | Northstar tenant admin | GET customer list | Only Northstar IDs |
| TISO-02 | Northstar tenant admin | PUT BluePeak customer ID | HTTP 404; unchanged |
| TISO-03 | Northstar tenant admin | DELETE BluePeak document ID | HTTP 404; unchanged |
| TISO-04 | Northstar manager | Create task with BluePeak user's UUID | HTTP 400; no row |
| TISO-05 | Northstar admin | Change JSON tenant_id to BluePeak on POST | Still owned by Northstar |
| TISO-06 | Platform admin | Request tenant-owned customer list | HTTP 403 |
| TISO-07 | Direct SQL as app_user without app.tenant_id | SELECT customers | Zero rows |

Always collect *actual* status, JSON, associated database state and pass/fail after execution. Expected results above are predictions, not measurements. Target for the test set: **zero successful forbidden cross-tenant reads or writes**.

## Procedure

Use the browser developer tools (Network tab) to capture logged-in requests. In Postman, retain cookies for separate test accounts in separate cookie jars, or use a client that explicitly controls cookie state. Repeat negative tests with changed UUIDs and all resource endpoints. For endpoints returning 404, confirm that data is preserved in the other tenant. Record defects and rerun tests after fixes. Optionally run OWASP ZAP against **localhost only** and k6 against the local demo; record configuration, distribution of latency and errors. Do not describe a planned test as a completed result.
