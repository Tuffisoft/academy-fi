"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { getSavedLeads } from "@/lib/data/saved-leads";
import { getLeadExportEmailSettings, sendLeadExportEmail } from "@/lib/email";
import { parseLeadExportEmailInput } from "@/lib/lead-research/email-export";
import { savedLeadsCsv } from "@/lib/lead-research/export-csv";
import { recordLeadExport } from "@/lib/lead-research/export-tracking";

export async function emailSavedLeadsAction(input: unknown) {
  const user = await requireUser();
  if (!getLeadExportEmailSettings().configured) return { success: false as const, error: "csvEmailNotConfigured" as const };
  const data = parseLeadExportEmailInput(input);
  if (!data) return { success: false as const, error: "csvEmailInvalid" as const };
  // Read ownership and campaign snapshots from the server. The client may send a selection,
  // such as only the leads that were not exported yet; every one of them must still be saved.
  const requested = new Set(data.leadIds);
  const leads = (await getSavedLeads()).filter(lead => requested.has(lead.id));
  if (leads.length !== data.leadIds.length) {
    return { success: false as const, error: "csvEmailLeadsChanged" as const };
  }
  const allowedPlaces = new Set(leads.map(lead => lead.placeId));
  if (data.places.some(place => !allowedPlaces.has(place.id))) return { success: false as const, error: "csvEmailInvalid" as const };
  const byPlace = new Map(data.places.map(place => [place.id, place]));
  const entries = leads.map(lead => ({ lead, place: byPlace.get(lead.placeId) }));
  const missingCount = entries.filter(entry => !entry.place).length;
  try {
    await sendLeadExportEmail({
      name: [...new Set(leads.map(lead => lead.authorName))].join(", "),
      count: leads.length, missingCount, csv: savedLeadsCsv(entries),
      requestId: data.requestId, userId: user.id,
    });
  } catch {
    return { success: false as const, error: "csvEmailError" as const };
  }
  // The email is out. Marking runs after it, keyed by the same requestId, so a retry neither
  // sends twice (Resend idempotency) nor creates a second export record.
  let markFailed = false;
  try {
    markFailed = (await recordLeadExport(user, { requestId: data.requestId, leadIds: data.leadIds, mode: "email" })) === null;
    revalidatePath("/[locale]/tools/calem/lead-research", "page");
  } catch { markFailed = true; }
  return { success: true as const, missingCount, markFailed, recipient: getLeadExportEmailSettings().recipient! };
}
