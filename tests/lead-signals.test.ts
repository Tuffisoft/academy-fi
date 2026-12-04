import { test } from "node:test";
import assert from "node:assert/strict";
import { websiteNeed, assessLead } from "../src/lib/lead-research/lead-assessment";
import {
  comparePlaceSignals,
  parsePlaceSignals,
  sharedWebsiteCounts,
  websiteHost,
} from "../src/lib/lead-research/place-signals";
import { websiteSignals, HEAVY_PAGE_BYTES } from "../src/lib/lead-research/website-quality";

const checks = (viewport: boolean | null, https: boolean | null = true) => [
  { id: "viewport", passed: viewport },
  { id: "is-on-https", passed: https },
];

test("review count is parsed from Google's userRatingCount and rejects junk", () => {
  assert.equal(parsePlaceSignals({ userRatingCount: 870 }).reviewCount, 870);
  assert.equal(parsePlaceSignals({ userRatingCount: 0 }).reviewCount, 0);
  for (const junk of [-1, 1.5, "870", null, undefined, Number.NaN])
    assert.equal(parsePlaceSignals({ userRatingCount: junk }).reviewCount, null);
});

test("sorting by reviews puts the most-reviewed first and unknown counts last", () => {
  const places = [{ reviewCount: 12 }, { reviewCount: null }, { reviewCount: 4657 }, { reviewCount: 870 }];
  assert.deepEqual(
    [...places].sort((a, b) => comparePlaceSignals(a, b, "reviewsHigh")).map((p) => p.reviewCount),
    [4657, 870, 12, null],
  );
});

test("places sharing a website host are flagged as branches; www and case are ignored", () => {
  assert.equal(websiteHost("https://WWW.Poco.de/filiale/bielefeld"), "poco.de");
  assert.equal(websiteHost("not a url"), null);
  const counts = sharedWebsiteCounts([
    { website: "https://www.poco.de/a" },
    { website: "https://poco.de/b" },
    { website: "https://www.aqua-comfort.net/" },
    { website: null },
  ]);
  assert.deepEqual([...counts], [["poco.de", 2]]);
});

test("website signals come from the Lighthouse report already fetched", () => {
  const audits = {
    "js-libraries": { details: { items: [
      { name: "jQuery", version: "1.8.3", npm: "jquery" },
      { name: "AngularJS", version: "1.7.9", npm: "angular" },
      { name: "React", version: "18.2.0", npm: "react" },
      { name: "jQuery", version: "3.7.1", npm: "jquery" },
    ] } },
    "total-byte-weight": { numericValue: HEAVY_PAGE_BYTES + 1 },
  };
  const signals = websiteSignals(audits, checks(false, false));
  assert.deepEqual(signals.map((s) => s.id), ["notMobileFriendly", "noHttps", "outdatedLibrary", "heavyPage"]);
  assert.equal(signals.find((s) => s.id === "outdatedLibrary")?.value, "jQuery 1.8.3, AngularJS 1.7.9");
  assert.equal(signals.find((s) => s.id === "heavyPage")?.value, "5.0 MB");
});

test("a modern, light, responsive site raises no signals; missing data is not a finding", () => {
  assert.deepEqual(websiteSignals({
    "js-libraries": { details: { items: [{ name: "jQuery", version: "3.7.1", npm: "jquery" }] } },
    "total-byte-weight": { numericValue: 900_000 },
  }, checks(true)), []);
  assert.deepEqual(websiteSignals({}, checks(null, null)), []);
});

test("a site that is not built for phones is high potential whatever its score", () => {
  const base = { status: "COMPLETED", qualityScore: 85 };
  assert.equal(websiteNeed(base).need, "lowPotential");
  assert.deepEqual(websiteNeed({ ...base, notMobileFriendly: true }), { need: "highPotential", reason: "notMobileFriendly" });
  const lead = assessLead({ ...base, notMobileFriendly: true }, { businessStatus: "OPERATIONAL", rating: 4.9, phone: "05251 123" });
  assert.equal(lead.priority, "first");
  // Unfinished audits stay open: the flag only counts on a completed report.
  assert.equal(websiteNeed({ status: "FAILED", qualityScore: null, notMobileFriendly: true }).need, "openPotential");
});
