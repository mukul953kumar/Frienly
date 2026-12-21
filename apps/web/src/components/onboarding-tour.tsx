"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { FrienlyLogo } from "@/components/ui-primitives";

const TOUR_SLIDES = [
  {
    id: 1,
    image: "/tour/slide-1.jpg",
    badge: "100% Free Forever",
    title: "Zero Paywalls. Zero Subscriptions.",
    description:
      "Every core feature on Frienly is completely free — unlimited Smart Matches, likes, and live chats with no hidden fees.",
    highlights: ["Free Smart Match", "Free Messaging", "No Paid Boosts"],
    icon: Sparkles,
  },
  {
    id: 2,
    image: "/tour/slide-2.jpg",
    badge: "Two Dedicated Modes",
    title: "Make Friends or Find a Date",
    description:
      "Keep platonic friendships and dating clearly separated with strict gender and age preferences that always respect your choice.",
    highlights: ["Make Friends", "Find a Date", "Strict Gender Filter"],
    icon: Users,
  },
  {
    id: 3,
    image: "/tour/slide-3.jpg",
    badge: "Private AI Verification",
    title: "Real People Behind Cute Avatars",
    description:
      "A quick private live selfie check stops fake accounts and bots. Your selfie is never shown publicly — your profile uses fun cartoon avatars.",
    highlights: ["Selfie Liveness Check", "Selfie Never Public", "Cartoon Avatars"],
    icon: ShieldCheck,
  },
  {
    id: 4,
    image: "/tour/slide-4.jpg",
    badge: "Instant Live Matching",
    title: "Direct Chat When You Both Match",
    description:
      "When two compatible people are online together, Smart Match pairs you in real time and opens direct chat with smart icebreakers.",
    highlights: ["Live Online Queue", "1-Tap Chat Invites", "Instant Thread"],
    icon: MessageCircleHeart,
  },
  {
    id: 5,
    image: "/tour/slide-5.jpg",
    badge: "Safety & Control",
    title: "Approximate Location & Full Control",
    description:
      "Exact GPS coordinates are never shared publicly. Save chats only when both of you agree, and pause, block, or report anytime.",
    highlights: ["Fuzzed GPS Privacy", "Mutual Save Chats", "24/7 Safety Tools"],
    icon: HeartHandshake,
  },
];

export function OnboardingTour() {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const slide = TOUR_SLIDES[index];
  const Icon = slide.icon;
  const isLast = index === TOUR_SLIDES.length - 1;

  function goNext() {
    setIndex((prev) => Math.min(TOUR_SLIDES.length - 1, prev + 1));
  }

  function goPrev() {
    setIndex((prev) => Math.max(0, prev - 1));
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between px-4 pt-3 pb-5 sm:px-5 sm:py-6">
      <header className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FrienlyLogo size="md" />
          <span className="rounded-full bg-[#36B982]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#1D7A54]">
            100% Free
          </span>
        </div>
        <div className="flex items-center gap-2">
          {!isLast && (
            <Link
              href="/auth"
              className="px-2 py-1 text-xs font-semibold text-[#6D5E70] hover:text-[#301B35]"
            >
              Skip
            </Link>
          )}
          <Link
            href="/auth"
            className="rounded-full bg-[#D978C7] px-4 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
          >
            Sign In
          </Link>
        </div>
      </header>

      <div
        onTouchStart={(e) => {
          touchStartX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          if (touchStartX.current === null) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
          const delta = endX - touchStartX.current;
          touchStartX.current = null;
          if (delta < -40) goNext();
          else if (delta > 40) goPrev();
        }}
        className="my-3 flex flex-1 flex-col justify-center"
      >
        <div className="relative overflow-hidden rounded-[28px] border-2 border-[#E8D7F0] bg-gradient-to-b from-white via-[#FDF7FC] to-[#F4DFF0] p-4 shadow-[0_14px_34px_-16px_rgba(217,120,199,0.45)] sm:p-5">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-bold text-[#301B35] shadow-2xs">
              <Icon className="h-3.5 w-3.5 text-[#D978C7]" />
              {slide.badge}
            </span>
            <span className="text-[11px] font-bold text-[#8A7C8D]">
              {index + 1} / {TOUR_SLIDES.length}
            </span>
          </div>

          <div className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA]">
            <img
              src={slide.image}
              alt={slide.title}
              className="h-full w-full object-cover"
            />
            {index > 0 && (
              <button
                type="button"
                aria-label="Previous slide"
                onClick={goPrev}
                className="absolute top-1/2 left-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#301B35] shadow-sm backdrop-blur-xs transition hover:bg-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            {!isLast && (
              <button
                type="button"
                aria-label="Next slide"
                onClick={goNext}
                className="absolute top-1/2 right-2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#301B35] shadow-sm backdrop-blur-xs transition hover:bg-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="mt-4 text-center">
            <h1 className="text-lg leading-snug font-extrabold text-[#301B35] sm:text-xl">
              {slide.title}
            </h1>
            <p className="mt-1.5 text-xs leading-relaxed text-[#6D5E70] sm:text-sm">
              {slide.description}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            {slide.highlights.map((item) => (
              <span
                key={item}
                className="rounded-full border border-[#E8D7F0] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#301B35]"
              >
                {item}
              </span>
            ))}
          </div>

          <div
            className="mt-4 flex items-center justify-center gap-1.5"
            role="tablist"
            aria-label="App tour slides"
          >
            {TOUR_SLIDES.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={idx === index}
                aria-label={`Slide ${idx + 1}: ${s.title}`}
                onClick={() => setIndex(idx)}
                className={`h-2 rounded-full transition-all ${
                  idx === index
                    ? "w-6 bg-[#D978C7]"
                    : "w-2 bg-[#E8D7F0] hover:bg-[#D978C7]/50"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        {isLast ? (
          <div className="space-y-2">
            <Link
              href="/auth?tab=register"
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#E083CE] to-[#C85FB5] py-3 text-sm font-semibold text-white shadow-[0_8px_22px_-6px_rgba(217,120,199,0.7)] transition hover:opacity-95"
            >
              <Sparkles className="h-4 w-4" />
              Create Free Account
            </Link>
            <Link
              href="/auth"
              className="flex min-h-[42px] w-full items-center justify-center rounded-full border border-[#E8D7F0] bg-white py-2.5 text-xs font-semibold text-[#301B35]"
            >
              Already have an account? Sign In
            </Link>
          </div>
        ) : (
          <div className="flex gap-2">
            {index > 0 && (
              <button
                type="button"
                onClick={goPrev}
                className="min-h-[46px] rounded-full border border-[#E8D7F0] bg-white px-5 py-3 text-sm font-semibold text-[#301B35]"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={goNext}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#E083CE] to-[#C85FB5] py-3 text-sm font-semibold text-white shadow-[0_8px_22px_-6px_rgba(217,120,199,0.7)]"
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}

        <p className="text-center text-[11px] text-[#8A7C8D]">
          18+ only •{" "}
          <Link href="/safety" className="underline hover:text-[#301B35]">
            Safety
          </Link>{" "}
          •{" "}
          <Link href="/privacy" className="underline hover:text-[#301B35]">
            Privacy Policy
          </Link>
        </p>
      </div>
    </div>
  );
}
