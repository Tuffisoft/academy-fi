export const BUSINESS_STATUSES = ["OPERATIONAL", "CLOSED_TEMPORARILY", "CLOSED_PERMANENTLY", "FUTURE_OPENING"] as const;
export type BusinessStatus = typeof BUSINESS_STATUSES[number];
export const DEFAULT_MINIMUM_GOOGLE_STARS = 3;
export type PlaceSignals = {
  businessStatus?: BusinessStatus | null;
  primaryType?: string | null;
  category?: string | null;
  rating?: number | null;
  /** Number of Google reviews: the best cheap proxy for an established business. */
  reviewCount?: number | null;
};
export type RawPlaceSignals = {
  businessStatus?: unknown;
  primaryType?: unknown;
  primaryTypeDisplayName?: { text?: unknown };
  rating?: unknown;
  userRatingCount?: unknown;
};

export function parsePlaceSignals(raw: RawPlaceSignals): PlaceSignals {
  return {
    businessStatus: BUSINESS_STATUSES.includes(raw.businessStatus as BusinessStatus) ? raw.businessStatus as BusinessStatus : null,
    primaryType: typeof raw.primaryType === "string" && raw.primaryType.trim() ? raw.primaryType : null,
    category: typeof raw.primaryTypeDisplayName?.text === "string" && raw.primaryTypeDisplayName.text.trim() ? raw.primaryTypeDisplayName.text : null,
    rating: typeof raw.rating === "number" && Number.isFinite(raw.rating) && raw.rating >= 1 && raw.rating <= 5 ? raw.rating : null,
    reviewCount: typeof raw.userRatingCount === "number" && Number.isInteger(raw.userRatingCount) && raw.userRatingCount >= 0 ? raw.userRatingCount : null,
  };
}

export function businessIsInactive(place: PlaceSignals) {
  return place.businessStatus === "CLOSED_PERMANENTLY" || place.businessStatus === "CLOSED_TEMPORARILY" || place.businessStatus === "FUTURE_OPENING";
}

export type PlaceSort = "default" | "status" | "starsHigh" | "starsLow" | "reviewsHigh";
export type LeadSuitability = "usable" | "review" | "unusable";
export function leadSuitability(place: PlaceSignals, minimumStars = DEFAULT_MINIMUM_GOOGLE_STARS): LeadSuitability {
  const rating = parsePlaceSignals(place).rating;
  if (place.businessStatus === "CLOSED_PERMANENTLY") return "unusable";
  if (place.businessStatus !== "OPERATIONAL" || rating == null || rating < minimumStars) return "review";
  return "usable";
}
export function matchesPlaceSignals(place: PlaceSignals, status: string, minimumStars: number) {
  return (status === "all" || (place.businessStatus ?? "UNKNOWN") === status) &&
    leadSuitability(place, minimumStars) !== "unusable";
}
export function comparePlaceSignals(a: PlaceSignals, b: PlaceSignals, sort: PlaceSort) {
  if (sort === "status") {
    const rank = (place: PlaceSignals) => place.businessStatus === "OPERATIONAL" ? 0 : !place.businessStatus ? 1 : place.businessStatus === "CLOSED_TEMPORARILY" ? 2 : place.businessStatus === "FUTURE_OPENING" ? 3 : 4;
    return rank(a) - rank(b);
  }
  if (sort === "reviewsHigh") {
    const first = parsePlaceSignals({ userRatingCount: a.reviewCount }).reviewCount;
    const second = parsePlaceSignals({ userRatingCount: b.reviewCount }).reviewCount;
    if (first == null) return second == null ? 0 : 1;
    if (second == null) return -1;
    return second - first;
  }
  if (sort === "starsHigh" || sort === "starsLow") {
    const first = parsePlaceSignals(a).rating;
    const second = parsePlaceSignals(b).rating;
    if (first == null) return second == null ? 0 : 1;
    if (second == null) return -1;
    return sort === "starsHigh" ? second - first : first - second;
  }
  return 0;
}

/** Host of a website without "www.", or null. Used to spot branches of one company. */
export function websiteHost(website: string | null | undefined): string | null {
  if (!website) return null;
  try {
    const host = new URL(website).hostname.toLowerCase().replace(/\.$/, "");
    return host.replace(/^www\./, "") || null;
  } catch {
    return null;
  }
}

/**
 * How many results of one search share each website host. Two or more places
 * on one website are branches of a chain: one decision maker, one website,
 * and usually a central marketing team rather than a local owner.
 */
export function sharedWebsiteCounts(places: readonly { website?: string | null }[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const place of places) {
    const host = websiteHost(place.website);
    if (host) counts.set(host, (counts.get(host) ?? 0) + 1);
  }
  for (const [host, count] of counts) if (count < 2) counts.delete(host);
  return counts;
}
