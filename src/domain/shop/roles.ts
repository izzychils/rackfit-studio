/** What a member of staff may do. The server checks this on every request. */
export const PERMISSIONS = [
  'catalog.read',
  'catalog.write',
  'stock.write',
  'orders.read',
  'orders.fulfil',
  'orders.settle',
  'settings.write',
  'staff.write',
  'audit.read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

export const ROLES = ['owner', 'admin', 'editor', 'fulfilment', 'support'] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_INFO: Record<Role, { label: string; about: string; may: readonly Permission[] }> = {
  owner: { label: 'Owner', about: 'Everything, including staff.', may: PERMISSIONS },
  admin: {
    label: 'Store admin',
    about: 'Products, stock, orders, delivery and settings. Cannot change staff.',
    may: PERMISSIONS.filter((p) => p !== 'staff.write'),
  },
  editor: { label: 'Catalog editor', about: 'Products and stock only.', may: ['catalog.read', 'catalog.write', 'stock.write'] },
  fulfilment: { label: 'Fulfilment', about: 'Moves orders along. Cannot change prices.', may: ['orders.read', 'orders.fulfil'] },
  support: { label: 'Support', about: 'Reads orders. Changes nothing.', may: ['orders.read'] },
};

export const can = (role: Role, permission: Permission): boolean => ROLE_INFO[role].may.includes(permission);
