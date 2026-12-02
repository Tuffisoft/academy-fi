"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { recordLeadExport } from "@/lib/lead-research/export-tracking";
import { parseLeadExportMark } from "@/lib/lead-research/export-mark-input";

// Marks leads after a CSV download, or by hand for leads that were transferred before tracking existed.
export async function markLeadsExportedAction(input: unknown) {
  const user = await requireUser();
  const data = parseLeadExportMark(input);
  if (!data) return { success: false as const, error: "invalidInput" as const };
  try {
    const marked = await recordLeadExport(user, data);
    if (marked === null) return { success: false as const, error: "notEditable" as const };
    revalidatePath("/[locale]/tools/calem/lead-research", "page");
    return { success: true as const, marked };
  } catch {
    return { success: false as const, error: "exportMarkError" as const };
  }
}
