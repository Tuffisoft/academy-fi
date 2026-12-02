import "server-only";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/session";
import { leadSearchScope } from "@/lib/lead-research/search-input";
import type { SavedLeadSummary } from "@/lib/lead-research/types";

export async function getSavedLeads(): Promise<SavedLeadSummary[]> {
  const user = await requireUser();
  const leads = await prisma.savedLead.findMany({
    where: leadSearchScope(user), orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true, userId: true, placeId: true, sourceSearchId: true, location: true, industry: true, createdAt: true, exportedAt: true, user: { select: { name: true } }, sourceSearch: { select: { location: true, industry: true } } },
  });
  return leads.map(({ user: author, sourceSearch, createdAt, exportedAt, ...lead }) => ({ ...lead, authorName: author.name, location: lead.location ?? sourceSearch?.location ?? null, industry: lead.industry ?? sourceSearch?.industry ?? null, createdAt: createdAt.toISOString(), exportedAt: exportedAt?.toISOString() ?? null }));
}
