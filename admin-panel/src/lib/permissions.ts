export type Role = "super_admin" | "admin" | "editor" | "viewer";

export const ROLES: { value: Role; label: string; description: string }[] = [
  { value: "super_admin", label: "Super admin", description: "Everything, including admin accounts and roles." },
  { value: "admin", label: "Admin", description: "Content, AI/credit configuration, settings, devices and tokens." },
  { value: "editor", label: "Editor", description: "Create and edit categories, templates, media and home content." },
  { value: "viewer", label: "Viewer", description: "Read-only access." },
];

export type Permission =
  | "content:write" //  categories, templates, media, home screen, carousel
  | "content:delete"
  | "config:write" //   AI config, credits, app settings, modules
  | "devices:write" //  adjust token balances
  | "admins:manage" //  admin accounts and roles
  | "audit:read";

const MATRIX: Record<Role, Permission[]> = {
  super_admin: ["content:write", "content:delete", "config:write", "devices:write", "admins:manage", "audit:read"],
  admin: ["content:write", "content:delete", "config:write", "devices:write", "audit:read"],
  editor: ["content:write"],
  viewer: [],
};

export function can(role: Role | null | undefined, permission: Permission) {
  return !!role && MATRIX[role].includes(permission);
}
