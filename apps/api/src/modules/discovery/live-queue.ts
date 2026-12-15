import { genderMatchesPreference } from "../../utils/domain";

export interface QueueInterest {
  id: string;
  slug: string;
  label: string;
  emoji: string;
}

export interface LiveQueueEntry {
  userId: string;
  socketId: string;
  mode: "friend" | "dating";
  gender: string;
  interestedIn: string[];
  age: number;
  ageMin: number;
  ageMax: number;
  displayName: string;
  photo: string | null;
  bio: string;
  city: string;
  area: string;
  verified: boolean;
  interests: QueueInterest[];
  excludedIds: Set<string>;
  joinedAt: number;
}

export function canPairLiveEntries(a: LiveQueueEntry, b: LiveQueueEntry) {
  if (a.userId === b.userId) return false;
  if (a.mode !== b.mode) return false;
  if (a.excludedIds.has(b.userId) || b.excludedIds.has(a.userId)) return false;
  if (a.age < b.ageMin || a.age > b.ageMax) return false;
  if (b.age < a.ageMin || b.age > a.ageMax) return false;
  return genderMatchesPreference(a.gender, a.interestedIn, b.gender, b.interestedIn);
}

export function computeLiveMatchSummary(a: LiveQueueEntry, b: LiveQueueEntry) {
  const aSlugs = new Set(a.interests.map((i) => i.slug));
  const shared = b.interests.filter((i) => aSlugs.has(i.slug));
  const compatibilityScore = Math.min(
    99,
    60 + Math.min(25, shared.length * 10) + (b.verified ? 10 : 0) + (b.bio ? 4 : 0)
  );
  const reasons = ["Live online match right now"];
  if (shared.length > 0) {
    reasons.push(
      `${shared.length} shared interests: ${shared.map((s) => s.label).join(", ")}`
    );
  }
  if (b.area || b.city) {
    reasons.push(`From ${[b.area, b.city].filter(Boolean).join(", ")}`);
  }
  if (b.verified) reasons.push("Verified profile");
  return { compatibilityScore, reasons };
}
