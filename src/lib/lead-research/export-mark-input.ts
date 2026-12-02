// Input checks for marking saved leads as exported. No server imports, so it can be tested on its own.

export const LEAD_EXPORT_MODES = ["email", "download", "manual"] as const;
export type LeadExportMode = (typeof LEAD_EXPORT_MODES)[number];

const REQUEST_ID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;

export function parseLeadExportMark(input: unknown): { requestId: string; leadIds: string[]; mode: Exclude<LeadExportMode, "email"> } | null {
  if (!input || typeof input !== "object") return null;
  const data = input as Record<string, unknown>;
  if (typeof data.requestId !== "string" || !REQUEST_ID.test(data.requestId)) return null;
  if (data.mode !== "download" && data.mode !== "manual") return null;
  if (!Array.isArray(data.leadIds) || !data.leadIds.length || data.leadIds.length > 10_000 ||
    !data.leadIds.every(id => typeof id === "string" && id.length > 0 && id.length <= 512) ||
    new Set(data.leadIds).size !== data.leadIds.length) return null;
  return { requestId: data.requestId, leadIds: data.leadIds as string[], mode: data.mode };
}
