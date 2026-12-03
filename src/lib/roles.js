export const ROOM_MANAGER_ROLES = new Set(['moderator', 'admin', 'superadmin', 'owner']);
export const ADMIN_ROLES = new Set(['admin', 'superadmin', 'owner']);

export function canManageRooms(user) {
  return ROOM_MANAGER_ROLES.has(user?.role);
}

export function isAdminUser(user) {
  return ADMIN_ROLES.has(user?.role);
}
