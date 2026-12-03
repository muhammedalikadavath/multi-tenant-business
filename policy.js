// Pure policy functions: database access must still enforce the tenant boundary.
export const permissions = Object.freeze({
  platform_admin: ['platform.tenants.read', 'platform.tenants.create', 'platform.tenants.update'],
  tenant_admin: ['tenant.read','users.read','users.create','users.update','employees.read','employees.create','employees.update','employees.delete','customers.read','customers.create','customers.update','customers.delete','tasks.read','tasks.create','tasks.update','tasks.delete','documents.read','documents.create','documents.update','documents.delete','audit.read'],
  manager: ['tenant.read','users.read','employees.read','customers.read','customers.create','customers.update','tasks.read','tasks.create','tasks.update','documents.read','documents.create','documents.update','audit.read'],
  staff: ['tenant.read','customers.read','tasks.read','tasks.update_assigned','documents.read']
});
export function can(role, permission) { return Boolean(permissions[role]?.includes(permission)); }
export function sameTenant(userTenantId, resourceTenantId) {
  return Boolean(userTenantId && resourceTenantId && String(userTenantId) === String(resourceTenantId));
}
export function mayAccess(user, resource, permission) {
  return Boolean(user && resource && user.role !== 'platform_admin' && sameTenant(user.tenant_id, resource.tenant_id) && can(user.role,permission));
}
export function mayUpdateTask(user, task) {
  if (!sameTenant(user.tenant_id, task.tenant_id)) return false;
  if (can(user.role,'tasks.update')) return true;
  return can(user.role,'tasks.update_assigned') && String(user.id) === String(task.assignee_id);
}
export function redactUser(u) { return {id:u.id,tenant_id:u.tenant_id,name:u.name,email:u.email,role:u.role,active:u.active}; }
