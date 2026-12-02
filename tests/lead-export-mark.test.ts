import { test } from "node:test";
import assert from "node:assert/strict";
import { parseLeadExportMark } from "../src/lib/lead-research/export-mark-input";

const requestId = "3f2a9c1e-5b7d-4e8a-9c21-7d4e5f6a8b90";

test("accepts a download or manual mark with unique lead ids", () => {
  assert.deepEqual(parseLeadExportMark({ requestId, leadIds: ["a", "b"], mode: "download" }), { requestId, leadIds: ["a", "b"], mode: "download" });
  assert.equal(parseLeadExportMark({ requestId, leadIds: ["a"], mode: "manual" })?.mode, "manual");
});

test("refuses email mode, which only the email action may record", () => {
  assert.equal(parseLeadExportMark({ requestId, leadIds: ["a"], mode: "email" }), null);
});

test("refuses a missing or malformed request id", () => {
  assert.equal(parseLeadExportMark({ leadIds: ["a"], mode: "download" }), null);
  assert.equal(parseLeadExportMark({ requestId: "not-a-uuid", leadIds: ["a"], mode: "download" }), null);
});

test("refuses empty, duplicate, oversized or non-string lead ids", () => {
  assert.equal(parseLeadExportMark({ requestId, leadIds: [], mode: "download" }), null);
  assert.equal(parseLeadExportMark({ requestId, leadIds: ["a", "a"], mode: "download" }), null);
  assert.equal(parseLeadExportMark({ requestId, leadIds: ["x".repeat(513)], mode: "download" }), null);
  assert.equal(parseLeadExportMark({ requestId, leadIds: [1], mode: "download" }), null);
  assert.equal(parseLeadExportMark({ requestId, leadIds: Array.from({ length: 10_001 }, (_, i) => `id${i}`), mode: "download" }), null);
});

test("refuses anything that is not an object", () => {
  assert.equal(parseLeadExportMark(null), null);
  assert.equal(parseLeadExportMark("download"), null);
});
