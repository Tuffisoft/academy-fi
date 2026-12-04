import type { QualityParts } from "./website-rating";
export type AuditSummary = {
  id: string;
  userId: string;
  placeId: string;
  status: string;
  qualityScore: number | null;
  parts?: QualityParts;
  /** The mobile report failed the viewport check: phones get a shrunken desktop page. */
  notMobileFriendly?: boolean;
  checkedAt: string | null;
  errorCode: string | null;
  batchId: string;
  startedAt: string | null;
  updatedAt: string;
};
