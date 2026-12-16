import type { Metadata } from "next";
import Link from "next/link";
import {
  Camera,
  Database,
  EyeOff,
  Lock,
  MapPin,
  MessageSquareLock,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import { TopHeader } from "@/components/navigation";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Detailed Privacy Policy for Frienly: how we handle 18+ verification, ephemeral live selfies, approximate GPS rounding, chat data, cookies, and account deletion.",
  alternates: {
    canonical: "/privacy",
  },
};

const SECTIONS = [
  {
    icon: UserCheck,
    title: "1. Eligibility & Age Verification (18+ Only)",
    points: [
      "Frienly is strictly for adults aged 18 to 100. Date of birth is validated server-side during sign-up and underage accounts are blocked.",
      "Your exact date of birth and email address are kept private and are never shown on public discovery cards or chat profiles—only your calculated age is visible.",
    ],
  },
  {
    icon: Camera,
    title: "2. Live Selfie Verification & Cartoon Avatars",
    points: [
      "To prevent fake accounts and impersonation, Smart Match requires a live camera selfie check.",
      "Your selfie is analyzed in memory strictly to confirm a real human face and set verified gender. Raw selfie images are NOT saved to our database or cloud storage and are NEVER visible to other users or moderators.",
      "Public profile uploads are disabled; members choose from built-in cartoon avatars matching their verified gender.",
    ],
  },
  {
    icon: MapPin,
    title: "3. Approximate Location Privacy",
    points: [
      "When you share GPS location for nearby Smart Match, exact coordinates are fuzzed (rounded) on our backend before storage.",
      "Exact GPS coordinates, street addresses, and live map pins are never stored or exposed to other users—only approximate distance (in km) and city/area labels are used.",
      "You can keep sharing disabled or update/limit your radius anytime in filters.",
    ],
  },
  {
    icon: Database,
    title: "4. Information We Store",
    points: [
      "Account details: email address, salted cryptographic password hash (bcryptjs), display name, date of birth, mode toggles (Make Friends / Find a Date), matching preferences, and selected interests.",
      "Session security data: hashed opaque session tokens, expiry timestamps, user-agent, and IP address metadata to protect against unauthorized access and allow instant session revocation.",
      "Safety records: block lists, abuse reports, and moderator audit logs required to keep the community safe.",
    ],
  },
  {
    icon: MessageSquareLock,
    title: "5. Ephemeral Live Chats & Saved Connections",
    points: [
      "When two users pair in the live queue, a temporary chat opens immediately. If either member clicks End Chat or leaves before accepting a connection request, the unconverted live chat is deleted.",
      "Conversations are saved in Chats only when both members accept a Friend Request or mutual Dating Match.",
      "Automated checks filter suspicious external links in messages to prevent phishing and spam.",
    ],
  },
  {
    icon: Lock,
    title: "6. Cookies, Security Controls & Zero Data Selling",
    points: [
      "Frienly uses essential session authentication cookies (HttpOnly, Secure over HTTPS) and local session fallback tokens solely to keep you signed in.",
      "We do NOT run third-party advertising trackers, and we do NOT sell or rent your personal data to advertisers or data brokers.",
      "All traffic is served over HTTPS with strict CORS origin validation, Helmet security headers, and rate limits across authentication, verification, messaging, and reporting endpoints.",
    ],
  },
  {
    icon: EyeOff,
    title: "7. Blocking, Reporting & Human Moderation",
    points: [
      "Blocking someone immediately removes any active friendship, dating match, pending requests, likes, and hides both profiles from each other.",
      "Reports are reviewed by human moderators rather than triggering automatic permanent bans.",
    ],
  },
  {
    icon: Trash2,
    title: "8. Your Controls, Deletion & Policy Updates",
    points: [
      "Pause discovery anytime from your Profile to become hidden from Smart Match without losing saved chats.",
      "Delete Account in Profile immediately revokes all active sessions, disconnects live sockets, and removes your profile from discovery.",
      "We may update this Privacy Policy as Frienly evolves; the latest version is always published at https://www.frienly.xyz/privacy.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="space-y-5 pb-10">
      <TopHeader title="Privacy Policy" showBrand={false} />

      <div className="space-y-4 px-4 md:px-6">
        <div className="rounded-3xl border border-[#E8D7F0] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-[#301B35]">
              <ShieldCheck className="h-5 w-5 text-[#36B982]" />
              Frienly Privacy Policy
            </div>
            <span className="rounded-full bg-[#FBF5FA] px-3 py-1 text-[11px] font-semibold text-[#8A7C8D]">
              Updated Dec 2026
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[#8A7C8D]">
            Your privacy and safety come first on Frienly (https://www.frienly.xyz). This page explains clearly what information we collect, why we process it, what we never store, and the controls you have over your account.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {SECTIONS.map(({ icon: Icon, title, points }) => (
            <section
              key={title}
              className="rounded-3xl border border-[#E8D7F0] bg-white p-4"
            >
              <div className="flex items-center gap-2">
                <Icon className="h-5 w-5 shrink-0 text-[#D978C7]" />
                <h2 className="text-sm font-bold text-[#301B35]">{title}</h2>
              </div>
              <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#8A7C8D]">
                {points.map((point) => (
                  <li key={point} className="flex gap-2">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D978C7]" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/safety"
            className="inline-block rounded-full border border-[#E8D7F0] bg-white px-5 py-2.5 text-xs font-semibold text-[#301B35]"
          >
            Safety Centre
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
