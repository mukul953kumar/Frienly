export interface CartoonAvatarOption {
  id: string;
  label: string;
  gender: "Man" | "Woman";
  dataUrl: string;
}

function makeCartoonSvg(cfg: {
  bg: string;
  skin: string;
  hair: string;
  shirt: string;
  hairStyle:
    | "short"
    | "spiky"
    | "cap"
    | "curly"
    | "sidepart"
    | "fade"
    | "messy"
    | "bob"
    | "ponytail"
    | "waves"
    | "buns"
    | "longstraight"
    | "braids"
    | "highbun";
  glasses?: boolean;
  shades?: boolean;
  beard?: boolean;
  earrings?: boolean;
  accessory?: "headphones" | "beanie" | "headband";
}) {
  const hairBack =
    cfg.hairStyle === "waves"
      ? `<path d="M36 68c0-26 18-42 44-42s44 16 44 42v36c0 8-8 12-16 10V72H52v42c-8 2-16-2-16-10V68z" fill="${cfg.hair}"/>`
      : cfg.hairStyle === "longstraight"
        ? `<path d="M38 66c0-24 18-40 42-40s42 16 42 40v48c-6 2-12 0-14-6V70H52v38c-2 6-8 8-14 6V66z" fill="${cfg.hair}"/>`
        : cfg.hairStyle === "bob"
          ? `<path d="M38 68c0-24 18-40 42-40s42 16 42 40v22c-6 4-14 2-14-6V68H52v16c0 8-8 10-14 6V68z" fill="${cfg.hair}"/>`
          : cfg.hairStyle === "ponytail"
            ? `<circle cx="116" cy="64" r="14" fill="${cfg.hair}"/><path d="M40 66c0-22 18-38 40-38s40 16 40 38v12H40V66z" fill="${cfg.hair}"/>`
            : cfg.hairStyle === "buns"
              ? `<circle cx="42" cy="40" r="14" fill="${cfg.hair}"/><circle cx="118" cy="40" r="14" fill="${cfg.hair}"/><path d="M42 66c0-22 17-36 38-36s38 14 38 36v10H42V66z" fill="${cfg.hair}"/>`
              : cfg.hairStyle === "highbun"
                ? `<circle cx="80" cy="24" r="15" fill="${cfg.hair}"/><path d="M42 66c0-22 17-36 38-36s38 14 38 36v10H42V66z" fill="${cfg.hair}"/>`
                : cfg.hairStyle === "braids"
                  ? `<path d="M40 66c0-22 18-38 40-38s40 16 40 38v10H40V66z" fill="${cfg.hair}"/><rect x="38" y="72" width="12" height="44" rx="6" fill="${cfg.hair}"/><rect x="110" y="72" width="12" height="44" rx="6" fill="${cfg.hair}"/><circle cx="44" cy="112" r="4" fill="${cfg.shirt}"/><circle cx="116" cy="112" r="4" fill="${cfg.shirt}"/>`
                  : "";

  const hairTop =
    cfg.hairStyle === "short"
      ? `<path d="M46 66c0-22 15-36 34-36s34 14 34 36c-8-10-20-14-34-14s-26 4-34 14z" fill="${cfg.hair}"/>`
      : cfg.hairStyle === "spiky"
        ? `<path d="M44 68l8-28 14 10 14-18 14 18 14-10 8 28c-10-10-22-14-36-14s-26 4-36 14z" fill="${cfg.hair}"/>`
        : cfg.hairStyle === "cap"
          ? `<path d="M44 58c2-20 16-30 36-30s34 10 36 30H44z" fill="${cfg.shirt}"/><path d="M42 56h84c4 0 6 6 0 8H42v-8z" fill="#301B35"/>`
          : cfg.hairStyle === "curly"
            ? `<circle cx="52" cy="44" r="14" fill="${cfg.hair}"/><circle cx="80" cy="36" r="16" fill="${cfg.hair}"/><circle cx="108" cy="44" r="14" fill="${cfg.hair}"/><circle cx="46" cy="60" r="10" fill="${cfg.hair}"/><circle cx="114" cy="60" r="10" fill="${cfg.hair}"/>`
            : cfg.hairStyle === "sidepart"
              ? `<path d="M45 66c0-24 16-38 37-38 18 0 32 12 33 34-10-8-22-11-36-8-14 3-24 6-34 12z" fill="${cfg.hair}"/>`
              : cfg.hairStyle === "fade"
                ? `<path d="M48 60c2-20 15-30 32-30s30 10 32 30c-10-6-20-8-32-8s-22 2-32 8z" fill="${cfg.hair}"/>`
                : cfg.hairStyle === "messy"
                  ? `<path d="M44 66c0-20 14-36 36-36s36 16 36 36l-10-10-12 6-14-8-14 8-12-6-10 10z" fill="${cfg.hair}"/>`
                  : `<path d="M46 64c4-14 18-22 34-22s30 8 34 22c-10-6-22-8-34-8s-24 2-34 8z" fill="${cfg.hair}"/>`;

  const beanie =
    cfg.accessory === "beanie"
      ? `<path d="M44 58c2-22 16-34 36-34s34 12 36 34H44z" fill="${cfg.shirt}"/><rect x="42" y="50" width="76" height="10" rx="5" fill="#301B35"/>`
      : "";

  const headband =
    cfg.accessory === "headband"
      ? `<path d="M45 58c10-12 22-16 35-16s25 4 35 16" stroke="${cfg.shirt}" stroke-width="6" stroke-linecap="round" fill="none"/>`
      : "";

  const headphones =
    cfg.accessory === "headphones"
      ? `<path d="M40 74c0-24 18-42 40-42s40 18 40 42" stroke="#301B35" stroke-width="6" fill="none"/><rect x="34" y="64" width="12" height="24" rx="6" fill="#D978C7"/><rect x="114" y="64" width="12" height="24" rx="6" fill="#D978C7"/>`
      : "";

  const beard = cfg.beard
    ? `<path d="M52 78c2 16 14 26 28 26s26-10 28-26c-4 10-14 16-28 16s-24-6-28-16z" fill="${cfg.hair}" opacity="0.85"/>`
    : "";

  const earrings = cfg.earrings
    ? `<circle cx="47" cy="84" r="4" fill="#F6C945"/><circle cx="113" cy="84" r="4" fill="#F6C945"/>`
    : "";

  const glasses = cfg.shades
    ? `<rect x="53" y="68" width="22" height="14" rx="5" fill="#301B35"/><rect x="85" y="68" width="22" height="14" rx="5" fill="#301B35"/><line x1="75" y1="73" x2="85" y2="73" stroke="#301B35" stroke-width="3"/>`
    : cfg.glasses
      ? `<rect x="54" y="68" width="20" height="14" rx="5" fill="none" stroke="#301B35" stroke-width="3"/><rect x="86" y="68" width="20" height="14" rx="5" fill="none" stroke="#301B35" stroke-width="3"/><line x1="74" y1="74" x2="86" y2="74" stroke="#301B35" stroke-width="3"/>`
      : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
    <rect width="160" height="160" fill="${cfg.bg}"/>
    ${hairBack}
    <path d="M32 160c6-30 24-44 48-44s42 14 48 44H32z" fill="${cfg.shirt}"/>
    <rect x="70" y="98" width="20" height="22" rx="8" fill="${cfg.skin}"/>
    <circle cx="80" cy="72" r="32" fill="${cfg.skin}"/>
    ${earrings}
    ${beard}
    <circle cx="66" cy="74" r="3.5" fill="#301B35"/>
    <circle cx="94" cy="74" r="3.5" fill="#301B35"/>
    <circle cx="58" cy="82" r="4.5" fill="#F4A4C0" opacity="0.55"/>
    <circle cx="102" cy="82" r="4.5" fill="#F4A4C0" opacity="0.55"/>
    <path d="M71 88c4 5 14 5 18 0" stroke="#301B35" stroke-width="3" stroke-linecap="round" fill="none"/>
    ${hairTop}
    ${beanie}
    ${headband}
    ${glasses}
    ${headphones}
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const CARTOON_AVATARS: CartoonAvatarOption[] = [
  {
    id: "male-1",
    label: "Chill Specs",
    gender: "Man",
    dataUrl: makeCartoonSvg({
      bg: "#E8D7F0",
      skin: "#F4C29F",
      hair: "#301B35",
      shirt: "#D978C7",
      hairStyle: "short",
      glasses: true,
    }),
  },
  {
    id: "male-2",
    label: "Indie Beats",
    gender: "Man",
    dataUrl: makeCartoonSvg({
      bg: "#F4DFF0",
      skin: "#D99B72",
      hair: "#2A1E2E",
      shirt: "#5E4370",
      hairStyle: "spiky",
      accessory: "headphones",
    }),
  },
  {
    id: "male-3",
    label: "Street Cap",
    gender: "Man",
    dataUrl: makeCartoonSvg({
      bg: "#E2ECFA",
      skin: "#EAB696",
      hair: "#3B2838",
      shirt: "#D978C7",
      hairStyle: "cap",
    }),
  },
  {
    id: "male-4",
    label: "Curly Vibe",
    gender: "Man",
    dataUrl: makeCartoonSvg({
      bg: "#E6F6EE",
      skin: "#C68863",
      hair: "#241628",
      shirt: "#36B982",
      hairStyle: "curly",
      glasses: true,
    }),
  },
  {
    id: "male-5",
    label: "Cool Shades",
    gender: "Man",
    dataUrl: makeCartoonSvg({
      bg: "#FFF0E0",
      skin: "#E8B18E",
      hair: "#2B192E",
      shirt: "#301B35",
      hairStyle: "fade",
      shades: true,
      beard: true,
    }),
  },
  {
    id: "male-6",
    label: "Cozy Beanie",
    gender: "Man",
    dataUrl: makeCartoonSvg({
      bg: "#EAE6FF",
      skin: "#F7CBB2",
      hair: "#3D2235",
      shirt: "#6C5CE7",
      hairStyle: "short",
      accessory: "beanie",
      beard: true,
    }),
  },
  {
    id: "male-7",
    label: "Classic Gent",
    gender: "Man",
    dataUrl: makeCartoonSvg({
      bg: "#E4F3FF",
      skin: "#D5956F",
      hair: "#241628",
      shirt: "#3B82F6",
      hairStyle: "sidepart",
      glasses: true,
      beard: true,
    }),
  },
  {
    id: "male-8",
    label: "Skater Boy",
    gender: "Man",
    dataUrl: makeCartoonSvg({
      bg: "#FCE8EF",
      skin: "#F4C29F",
      hair: "#4A2740",
      shirt: "#EC4899",
      hairStyle: "messy",
      shades: true,
    }),
  },
  {
    id: "female-1",
    label: "Blossom Bob",
    gender: "Woman",
    dataUrl: makeCartoonSvg({
      bg: "#F4DFF0",
      skin: "#F7CBB2",
      hair: "#3D2235",
      shirt: "#D978C7",
      hairStyle: "bob",
    }),
  },
  {
    id: "female-2",
    label: "Lofi Girl",
    gender: "Woman",
    dataUrl: makeCartoonSvg({
      bg: "#E8D7F0",
      skin: "#E8B18E",
      hair: "#2B192E",
      shirt: "#7A4C8C",
      hairStyle: "waves",
      accessory: "headphones",
      glasses: true,
    }),
  },
  {
    id: "female-3",
    label: "Sunny Pony",
    gender: "Woman",
    dataUrl: makeCartoonSvg({
      bg: "#FFF0E5",
      skin: "#D5956F",
      hair: "#301B35",
      shirt: "#36B982",
      hairStyle: "ponytail",
      earrings: true,
    }),
  },
  {
    id: "female-4",
    label: "Star Buns",
    gender: "Woman",
    dataUrl: makeCartoonSvg({
      bg: "#E6F6EE",
      skin: "#F4C29F",
      hair: "#4A2740",
      shirt: "#D978C7",
      hairStyle: "buns",
      glasses: true,
    }),
  },
  {
    id: "female-5",
    label: "Velvet Glam",
    gender: "Woman",
    dataUrl: makeCartoonSvg({
      bg: "#FFE8F3",
      skin: "#EAB696",
      hair: "#241628",
      shirt: "#E11D48",
      hairStyle: "longstraight",
      shades: true,
      earrings: true,
    }),
  },
  {
    id: "female-6",
    label: "Boho Braids",
    gender: "Woman",
    dataUrl: makeCartoonSvg({
      bg: "#FFF5DB",
      skin: "#C68863",
      hair: "#2A1E2E",
      shirt: "#F59E0B",
      hairStyle: "braids",
      earrings: true,
    }),
  },
  {
    id: "female-7",
    label: "Rose Crown",
    gender: "Woman",
    dataUrl: makeCartoonSvg({
      bg: "#EAE6FF",
      skin: "#F7CBB2",
      hair: "#3B2838",
      shirt: "#8B5CF6",
      hairStyle: "highbun",
      accessory: "headband",
      earrings: true,
    }),
  },
  {
    id: "female-8",
    label: "Mint Muse",
    gender: "Woman",
    dataUrl: makeCartoonSvg({
      bg: "#DFF7F2",
      skin: "#D99B72",
      hair: "#301B35",
      shirt: "#10B981",
      hairStyle: "waves",
      accessory: "headband",
      glasses: true,
    }),
  },
];

export function resolveAvatarUrl(avatarId?: string | null) {
  if (!avatarId) return null;
  const clean = avatarId.replace(/^avatar:/, "");
  return CARTOON_AVATARS.find((a) => a.id === clean)?.dataUrl ?? null;
}
