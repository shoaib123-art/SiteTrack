import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export interface AuditParams {
  tenantId: string;
  actorId?: string | null;
  action: string;
  entity: string;
  entityId: string;
  before?: unknown;
  after?: unknown;
  ipAddress?: string | null;
}

export async function logAudit(params: AuditParams) {
  try {
    await prisma.auditLog.create({
      data: {
        tenantId: params.tenantId,
        actorId: params.actorId ?? null,
        action: params.action,
        entity: params.entity,
        entityId: params.entityId,
        before:
          params.before !== undefined
            ? (params.before as Prisma.InputJsonValue)
            : undefined,
        after:
          params.after !== undefined
            ? (params.after as Prisma.InputJsonValue)
            : undefined,
        ipAddress: params.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error("Audit log failed:", err);
  }
}
