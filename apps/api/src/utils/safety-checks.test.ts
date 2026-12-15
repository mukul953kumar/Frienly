import test from "node:test";
import assert from "node:assert/strict";
import { computeRiskScore, containsSuspiciousLink } from "./safety-checks";

test("containsSuspiciousLink flags external spam URLs", () => {
  assert.equal(containsSuspiciousLink("DM me at https://t.me/spam"), true);
  assert.equal(containsSuspiciousLink("Anyone up for coffee at 5 PM?"), false);
});

test("computeRiskScore weights reports, verification, and account age", () => {
  const highRisk = computeRiskScore({
    openReports: 3,
    isVerified: false,
    accountAgeHours: 6,
  });
  const lowRisk = computeRiskScore({
    openReports: 0,
    isVerified: true,
    accountAgeHours: 240,
  });
  assert.equal(highRisk, 100);
  assert.equal(lowRisk, 0);
});
