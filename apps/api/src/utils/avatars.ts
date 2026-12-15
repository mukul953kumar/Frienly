export const MALE_AVATAR_IDS = [
  "male-1",
  "male-2",
  "male-3",
  "male-4",
  "male-5",
  "male-6",
  "male-7",
  "male-8",
] as const;

export const FEMALE_AVATAR_IDS = [
  "female-1",
  "female-2",
  "female-3",
  "female-4",
  "female-5",
  "female-6",
  "female-7",
  "female-8",
] as const;

export const ALL_AVATAR_IDS = [...MALE_AVATAR_IDS, ...FEMALE_AVATAR_IDS] as const;

export function isValidAvatarForGender(avatarId: string, gender: string) {
  if (gender === "Man") {
    return (MALE_AVATAR_IDS as readonly string[]).includes(avatarId);
  }
  if (gender === "Woman") {
    return (FEMALE_AVATAR_IDS as readonly string[]).includes(avatarId);
  }
  return (ALL_AVATAR_IDS as readonly string[]).includes(avatarId);
}

export function extractAvatarId(photos: Array<{ url: string }> | undefined | null) {
  const first = photos?.[0]?.url;
  if (!first || !first.startsWith("avatar:")) return null;
  const id = first.slice("avatar:".length);
  return (ALL_AVATAR_IDS as readonly string[]).includes(id) ? id : null;
}
