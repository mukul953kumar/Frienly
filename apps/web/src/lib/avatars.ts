export interface CartoonAvatarOption {
  id: string;
  label: string;
  gender: "Man" | "Woman";
  dataUrl: string;
}

export const CARTOON_AVATARS: CartoonAvatarOption[] = [
  { id: "male-1", label: "Chill Specs", gender: "Man", dataUrl: "/avatars/male-1.jpg" },
  { id: "male-2", label: "Indie Beats", gender: "Man", dataUrl: "/avatars/male-2.jpg" },
  { id: "male-3", label: "Street Cap", gender: "Man", dataUrl: "/avatars/male-3.jpg" },
  { id: "male-4", label: "Curly Vibe", gender: "Man", dataUrl: "/avatars/male-4.jpg" },
  { id: "male-5", label: "Cool Shades", gender: "Man", dataUrl: "/avatars/male-5.jpg" },
  { id: "male-6", label: "Cozy Beanie", gender: "Man", dataUrl: "/avatars/male-6.jpg" },
  { id: "male-7", label: "Classic Gent", gender: "Man", dataUrl: "/avatars/male-7.jpg" },
  { id: "male-8", label: "Skater Boy", gender: "Man", dataUrl: "/avatars/male-8.jpg" },
  { id: "female-1", label: "Blossom Bob", gender: "Woman", dataUrl: "/avatars/female-1.jpg" },
  { id: "female-2", label: "Lofi Girl", gender: "Woman", dataUrl: "/avatars/female-2.jpg" },
  { id: "female-3", label: "Sunny Pony", gender: "Woman", dataUrl: "/avatars/female-3.jpg" },
  { id: "female-4", label: "Star Buns", gender: "Woman", dataUrl: "/avatars/female-4.jpg" },
  { id: "female-5", label: "Velvet Glam", gender: "Woman", dataUrl: "/avatars/female-5.jpg" },
  { id: "female-6", label: "Lavender Beret", gender: "Woman", dataUrl: "/avatars/female-6.jpg" },
  { id: "female-7", label: "Boho Curls", gender: "Woman", dataUrl: "/avatars/female-7.jpg" },
  { id: "female-8", label: "Peach Hoodie", gender: "Woman", dataUrl: "/avatars/female-8.jpg" },
];

export function resolveAvatarUrl(avatarId?: string | null) {
  if (!avatarId) return null;
  const clean = avatarId.replace(/^avatar:/, "");
  return CARTOON_AVATARS.find((a) => a.id === clean)?.dataUrl ?? null;
}
