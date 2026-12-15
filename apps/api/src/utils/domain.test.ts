import test from "node:test";
import assert from "node:assert/strict";
import {
  addLivePairCooldown,
  fuzzCoordinates,
  genderMatchesPreference,
  hasLivePairCooldown,
  haversineKm,
  isEveryonePreference,
  oppositeGenderPreference,
  orderedPair,
} from "./domain";

test("orderedPair sorts user IDs deterministically", () => {
  assert.deepEqual(orderedPair("b", "a"), ["a", "b"]);
  assert.deepEqual(orderedPair("a", "b"), ["a", "b"]);
});

test("fuzzCoordinates hides exact coordinates", () => {
  const exact = { lat: 12.971891, lng: 77.641154 };
  const fuzzed = fuzzCoordinates(exact.lat, exact.lng);
  assert.notEqual(fuzzed.approxLat, exact.lat);
  assert.notEqual(fuzzed.approxLng, exact.lng);
  const kmShift = haversineKm(exact.lat, exact.lng, fuzzed.approxLat, fuzzed.approxLng);
  assert.ok(kmShift <= 2);
});

test("genderMatchesPreference enforces mutual preference compatibility", () => {
  assert.equal(
    genderMatchesPreference("Man", ["Women"], "Woman", ["Men"]),
    true
  );
  assert.equal(
    genderMatchesPreference("Man", ["Women"], "Woman", ["Women"]),
    false
  );
  assert.equal(
    genderMatchesPreference("Non-binary", ["Everyone"], "Woman", ["Everyone"]),
    true
  );
});

test("oppositeGenderPreference and isEveryonePreference map defaults accurately", () => {
  assert.deepEqual(oppositeGenderPreference("Man"), ["Women"]);
  assert.deepEqual(oppositeGenderPreference("Woman"), ["Men"]);
  assert.deepEqual(oppositeGenderPreference("Pending"), ["Everyone"]);
  assert.equal(isEveryonePreference(["Everyone"]), true);
  assert.equal(isEveryonePreference(["Women"]), false);
});

test("addLivePairCooldown tracks symmetric cooldown and expiry", () => {
  addLivePairCooldown("u-a", "u-b", 60_000);
  assert.equal(hasLivePairCooldown("u-a", "u-b"), true);
  assert.equal(hasLivePairCooldown("u-b", "u-a"), true);
  addLivePairCooldown("u-c", "u-d", -1);
  assert.equal(hasLivePairCooldown("u-c", "u-d"), false);
});
