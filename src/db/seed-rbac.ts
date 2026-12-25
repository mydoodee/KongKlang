import "dotenv/config";
import { getDb, type Database } from "@/db";
import { permissions, rolePermissions, roles } from "@/db/schema";
import {
  SYSTEM_PERMISSIONS,
  SYSTEM_ROLES,
} from "@/modules/memberships/rbac.constants";

export async function ensureSystemRbacSeeded(db: Database = getDb()): Promise<void> {
  await db
    .insert(permissions)
    .values(
      SYSTEM_PERMISSIONS.map((p) => ({
        code: p.code,
        name: p.name,
        module: p.module,
        description: p.description,
      }))
    )
    .onConflictDoNothing({ target: permissions.code });

  await db
    .insert(roles)
    .values(
      SYSTEM_ROLES.map((r) => ({
        code: r.code,
        name: r.name,
        scope: r.scope,
        description: r.description,
        isSystem: true,
      }))
    )
    .onConflictDoNothing({ target: roles.code });

  const allRoles = await db.select().from(roles);
  const allPermissions = await db.select().from(permissions);

  const roleIdByCode = new Map(allRoles.map((r) => [r.code, r.id]));
  const permIdByCode = new Map(allPermissions.map((p) => [p.code, p.id]));

  const pairs: Array<{ roleId: string; permissionId: string }> = [];
  for (const roleDef of SYSTEM_ROLES) {
    const roleId = roleIdByCode.get(roleDef.code);
    if (!roleId) continue;
    for (const permCode of roleDef.permissions) {
      const permissionId = permIdByCode.get(permCode);
      if (!permissionId) continue;
      pairs.push({ roleId, permissionId });
    }
  }

  if (pairs.length > 0) {
    await db.insert(rolePermissions).values(pairs).onConflictDoNothing();
  }
}

const isDirectRun =
  typeof process !== "undefined" &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("src/db/seed-rbac.ts");

if (isDirectRun) {
  ensureSystemRbacSeeded()
    .then(() => {
      console.info("[seed-rbac] System roles and permissions seeded successfully.");
      process.exit(0);
    })
    .catch((error: unknown) => {
      console.error("[seed-rbac] Failed:", error);
      process.exit(1);
    });
}
