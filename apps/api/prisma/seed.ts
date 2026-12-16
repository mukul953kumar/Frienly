import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/utils/crypto";

const prisma = new PrismaClient();

const INTERESTS = [
  { slug: "music", label: "Music", emoji: "🎵" },
  { slug: "photography", label: "Photography", emoji: "📷" },
  { slug: "travel", label: "Travel", emoji: "✈️" },
  { slug: "coffee", label: "Coffee", emoji: "☕" },
  { slug: "football", label: "Football", emoji: "⚽" },
  { slug: "writing", label: "Writing", emoji: "✍️" },
  { slug: "nature", label: "Nature", emoji: "🌿" },
  { slug: "cooking", label: "Cooking", emoji: "🍳" },
];

async function main() {
  for (const item of INTERESTS) {
    await prisma.interest.upsert({
      where: { slug: item.slug },
      update: { label: item.label, emoji: item.emoji },
      create: item,
    });
  }

  const adminEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_SEED_PASSWORD;

  if (adminEmail && adminPassword && adminPassword.length >= 12) {
    const existingAdmin = await prisma.user.findUnique({
      where: { email: adminEmail },
    });

    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          email: adminEmail,
          passwordHash: await hashPassword(adminPassword),
          dob: new Date("1998-01-15"),
          isAdultVerified: true,
          role: "SUPER_ADMIN",
          profile: {
            create: {
              displayName: "Frienly Admin",
              gender: "Non-binary",
              city: "Bengaluru",
              area: "Indiranagar",
              isHidden: true,
            },
          },
          modes: { create: { friendEnabled: true, datingEnabled: false } },
          preferences: { create: {} },
          verification: {
            create: { emailVerified: true, livenessStatus: "APPROVED" },
          },
        },
      });
    }
  }

  console.info("Seeded interests.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
