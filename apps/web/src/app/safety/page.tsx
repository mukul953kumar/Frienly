import type { Metadata } from "next";
import Link from "next/link";
import { Lock, MapPin, Scale, ShieldCheck, UserCheck } from "lucide-react";
import { TopHeader } from "@/components/navigation";

export const metadata: Metadata = {
  title: "Privacy & Safety Centre",
  description:
    "Learn how Frienly protects your privacy with 18+ AI selfie verification, approximate location rounding, zero gender paywalls, and human moderation.",
  alternates: {
    canonical: "/safety",
  },
};

const RULES = [
  {
    icon: Scale,
    title: "Equal Treatment for All Genders",
    body: "No gender-based pricing, coins, or messaging paywalls. Discovery, matching, and normal chat remain free.",
  },
  {
    icon: UserCheck,
    title: "Strict 18+ & Anti-Fraud",
    body: "Only adults aged 18+ may register. Live selfie checks, duplicate prevention, and moderator review keep fake accounts out.",
  },
  {
    icon: MapPin,
    title: "Approximate Location Privacy",
    body: "Nearby discovery rounds coordinates server-side and never exposes exact GPS locations, home addresses, or street pins.",
  },
  {
    icon: Lock,
    title: "Data & Grievance Rights",
    body: "You can pause visibility, block users instantly, export your data, or delete your account anytime from Profile & Safety.",
  },
];

export default function SafetyPage() {
  return (
    <div className="space-y-5 pb-8">
      <TopHeader title="Privacy & Safety Centre" showBrand={false} />

      <div className="space-y-4 px-4 md:px-6">
        <div className="rounded-3xl border border-[#E8D7F0] bg-white p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-[#301B35]">
            <ShieldCheck className="h-5 w-5 text-[#36B982]" />
            Frienly Trust Commitments
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#8A7C8D]">
            Friend Mode and Dating Mode remain strictly separated. Reports trigger human moderation rather than automated permanent bans.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {RULES.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="rounded-3xl border border-[#E8D7F0] bg-white p-4"
            >
              <Icon className="h-5 w-5 text-[#D978C7]" />
              <h2 className="mt-2 text-sm font-bold text-[#301B35]">{title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#8A7C8D]">{body}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/privacy"
            className="inline-block rounded-full border border-[#D978C7] bg-[#FBF5FA] px-5 py-2.5 text-xs font-semibold text-[#301B35]"
          >
            Read Full Privacy Policy
          </Link>
          <Link
            href="/profile"
            className="inline-block rounded-full border border-[#E8D7F0] bg-white px-5 py-2.5 text-xs font-semibold text-[#301B35]"
          >
            ← Back to Profile
          </Link>
        </div>
      </div>
    </div>
  );
}
