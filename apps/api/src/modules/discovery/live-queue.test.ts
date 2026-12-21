import test from "node:test";
import assert from "node:assert/strict";
import {
  canPairLiveEntries,
  computeLiveMatchSummary,
  type LiveQueueEntry,
} from "./live-queue";

function makeEntry(overrides: Partial<LiveQueueEntry>): LiveQueueEntry {
  return {
    userId: "u1",
    socketId: "s1",
    mode: "dating",
    gender: "Man",
    interestedIn: ["Women"],
    age: 24,
    ageMin: 18,
    ageMax: 35,
    displayName: "User",
    photo: null,
    bio: "Hello",
    city: "Bengaluru",
    area: "Indiranagar",
    verified: true,
    interests: [{ id: "1", slug: "music", label: "Music", emoji: "🎵" }],
    excludedIds: new Set<string>(),
    joinedAt: Date.now(),
    ...overrides,
  };
}

test("canPairLiveEntries pairs compatible users in same mode only", () => {
  const man = makeEntry({ userId: "u1", gender: "Man", interestedIn: ["Women"] });
  const woman = makeEntry({ userId: "u2", gender: "Woman", interestedIn: ["Men"] });
  const wrongMode = makeEntry({ userId: "u3", mode: "friend", gender: "Woman", interestedIn: ["Men"] });

  assert.equal(canPairLiveEntries(man, woman), true);
  assert.equal(canPairLiveEntries(man, wrongMode), false);
});

test("canPairLiveEntries strictly enforces selected gender preference", () => {
  const seeker = makeEntry({ userId: "u1", gender: "Man", interestedIn: ["Women"] });
  const otherManOpen = makeEntry({ userId: "u2", gender: "Man", interestedIn: ["Everyone"] });
  const womanWantingWomen = makeEntry({ userId: "u3", gender: "Woman", interestedIn: ["Women"] });
  assert.equal(canPairLiveEntries(seeker, otherManOpen), false);
  assert.equal(canPairLiveEntries(seeker, womanWantingWomen), false);
});

test("canPairLiveEntries respects blocks and age bounds", () => {
  const u1 = makeEntry({ userId: "u1", excludedIds: new Set(["u2"]) });
  const u2 = makeEntry({ userId: "u2", gender: "Woman", interestedIn: ["Men"] });
  assert.equal(canPairLiveEntries(u1, u2), false);

  const older = makeEntry({ userId: "u3", gender: "Woman", interestedIn: ["Men"], age: 40 });
  assert.equal(canPairLiveEntries(makeEntry({ userId: "u1", ageMax: 30 }), older), false);
});

test("computeLiveMatchSummary reports live status and shared interests", () => {
  const a = makeEntry({ userId: "u1" });
  const b = makeEntry({ userId: "u2", gender: "Woman", interestedIn: ["Men"] });
  const summary = computeLiveMatchSummary(a, b);
  assert.ok(summary.compatibilityScore >= 70);
  assert.equal(summary.reasons[0], "Live online match right now");
});
