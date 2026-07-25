import { prisma } from "@/lib/prisma";

export async function logAudit(entry: {
  entityType: string;
  entityId: string;
  action: string;
  field?: string;
  oldValue?: string | null;
  newValue?: string | null;
  changedByUserId: string;
}) {
  await prisma.auditLog.create({
    data: {
      entityType: entry.entityType,
      entityId: entry.entityId,
      action: entry.action,
      field: entry.field,
      oldValue: entry.oldValue ?? null,
      newValue: entry.newValue ?? null,
      changedByUserId: entry.changedByUserId,
    },
  });
}
