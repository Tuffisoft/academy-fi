import "server-only";
import { prisma } from "@/lib/prisma";
import { leadSearchScope } from "@/lib/lead-research/search-input";

import type { LeadExportMode } from "./export-mark-input";

/**
 * Records one export and marks the leads in it that had not been exported before.
 * A lead keeps the date of its first export, so re-exports change nothing on it.
 * Retrying with the same requestId reuses the record and marks nothing twice.
 * Returns how many leads were newly marked, or null if a lead is outside the user's scope.
 */
export async function recordLeadExport(user: { id: string; role?: string | null }, input: {
  requestId: string; leadIds: string[]; mode: LeadExportMode;
}) {
  return prisma.$transaction(async (tx) => {
    const allowed = await tx.savedLead.count({ where: { id: { in: input.leadIds }, ...leadSearchScope(user) } });
    if (allowed !== input.leadIds.length) return null;
    const record = await tx.leadExport.upsert({
      where: { requestId: input.requestId },
      create: { userId: user.id, requestId: input.requestId, mode: input.mode, count: input.leadIds.length },
      update: {},
      select: { id: true, createdAt: true },
    });
    const marked = await tx.savedLead.updateMany({
      where: { id: { in: input.leadIds }, exportedAt: null, ...leadSearchScope(user) },
      data: { exportedAt: record.createdAt, exportId: record.id },
    });
    return marked.count;
  });
}
