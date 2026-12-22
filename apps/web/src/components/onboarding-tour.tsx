"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Heart,
  HeartHandshake,
  Lock,
  MapPin,
  MessageCircleHeart,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { FrienlyLogo } from "@/components/ui-primitives";

const TOUR_STORAGE_KEY = "frienly_tour_step";

const TOUR_SLIDES = [
  {
    id: 1,
    badge: "Thoughtful Connections",
    title: "Meet people nearby, without pressure",
    description:
      "Connect for genuine friendships or meaningful dates at your own pace. Core matching and chat are open to everyone without paid tiers.",
    highlights: ["Friends & Dating", "Open Access", "No Paid Tiers"],
    icon: Sparkles,
  },
  {
    id: 2,
    badge: "Clear Intentions",
    title: "Separate spaces, your exact filters",
    description:
      "Make Friends and Find a Date stay separate. Your selected gender, age, and distance preferences always guide who appears in discovery.",
    highlights: ["Make Friends", "Find a Date", "Strict Preferences"],
    icon: Users,
  },
  {
    id: 3,
    badge: "Liveness Verified",
    title: "Real faces checked, never stored",
    description:
      "A quick camera check confirms a real face before matching. Your selfie is never saved or shown — profiles use 3D avatars only.",
    highlights: ["Selfie Not Saved", "3D Avatar Profiles", "Verified Accounts"],
    icon: ShieldCheck,
  },
  {
    id: 4,
    badge: "Live Matching",
    title: "Mutual live chat when both are ready",
    description:
      "When two compatible users are online together, Frienly pairs you and opens a direct chat. Accept, save, or leave any conversation anytime.",
    highlights: ["Online Queue", "Mutual Consent", "Thoughtful Prompts"],
    icon: MessageCircleHeart,
  },
  {
    id: 5,
    badge: "Privacy & Safety",
    title: "Approximate location and user control",
    description:
      "Exact GPS coordinates are never shared with others. Block or report in one tap, and delete your account anytime from Profile settings.",
    highlights: ["Fuzzed GPS", "Block & Report", "Account Deletion"],
    icon: HeartHandshake,
  },
];

function SlideScene({ slideId }: { slideId: number }) {
  if (slideId === 1) {
    return (
      <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-gradient-to-br from-[#FFF7FD] via-[#F9ECF7] to-[#F4DFF0]">
        <div className="absolute h-44 w-44 rounded-full border border-[#D978C7]/25" />
        <div className="absolute h-30 w-30 rounded-full border border-[#D978C7]/40" />

        <img
          src="/avatars/female-2.jpg"
          alt="Frienly member avatar"
          className="absolute top-4 left-7 h-12 w-12 rounded-full border-3 border-white object-cover shadow-md sm:h-14 sm:w-14"
        />
        <img
          src="/avatars/male-4.jpg"
          alt="Frienly member avatar"
          className="absolute top-4 right-7 h-12 w-12 rounded-full border-3 border-white object-cover shadow-md sm:h-14 sm:w-14"
        />
        <img
          src="/avatars/male-2.jpg"
          alt="Frienly member avatar"
          className="absolute bottom-5 left-9 h-12 w-12 rounded-full border-3 border-white object-cover shadow-md sm:h-14 sm:w-14"
        />
        <img
          src="/avatars/female-3.jpg"
          alt="Frienly member avatar"
          className="absolute right-9 bottom-5 h-12 w-12 rounded-full border-3 border-white object-cover shadow-md sm:h-14 sm:w-14"
        />

        <div className="relative z-10 flex flex-col items-center">
          <div className="h-20 w-20 overflow-hidden rounded-full border-4 border-white shadow-lg ring-4 ring-[#D978C7]/35 sm:h-22 sm:w-22">
            <img
              src="/avatars/female-1.jpg"
              alt="Featured Frienly avatar"
              className="h-full w-full object-cover"
            />
          </div>
          <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#301B35] shadow-xs">
            <span className="h-1.5 w-1.5 rounded-full bg-[#36B982]" />
            Verified Community
          </span>
        </div>
      </div>
    );
  }

  if (slideId === 2) {
    return (
      <div className="grid h-full w-full grid-cols-2 gap-2.5 bg-[#FBF5FA] p-3.5 sm:gap-3 sm:p-4">
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#E8D7F0] bg-gradient-to-b from-white to-[#F4DFF0] p-2.5 shadow-2xs">
          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#F4DFF0] px-2 py-0.5 text-[10px] font-bold text-[#7A3573]">
            <Users className="h-3 w-3 text-[#D978C7]" />
            Friends
          </span>
          <div className="flex -space-x-3">
            <img
              src="/avatars/male-1.jpg"
              alt="Friend mode avatar"
              className="h-14 w-14 rounded-full border-3 border-white object-cover shadow-sm sm:h-15 sm:w-15"
            />
            <img
              src="/avatars/female-2.jpg"
              alt="Friend mode avatar"
              className="h-14 w-14 rounded-full border-3 border-white object-cover shadow-sm sm:h-15 sm:w-15"
            />
          </div>
          <p className="mt-2 text-[10px] font-semibold text-[#6D5E70]">
            Hangouts &amp; Talks
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#FECDD3] bg-gradient-to-b from-white to-[#FFE4E6] p-2.5 shadow-2xs">
          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-[#FFE4E6] px-2 py-0.5 text-[10px] font-bold text-[#BE123C]">
            <Heart className="h-3 w-3 fill-[#E11D48] text-[#E11D48]" />
            Dating
          </span>
          <div className="flex -space-x-3">
            <img
              src="/avatars/male-5.jpg"
              alt="Dating mode avatar"
              className="h-14 w-14 rounded-full border-3 border-white object-cover shadow-sm sm:h-15 sm:w-15"
            />
            <img
              src="/avatars/female-5.jpg"
              alt="Dating mode avatar"
              className="h-14 w-14 rounded-full border-3 border-white object-cover shadow-sm sm:h-15 sm:w-15"
            />
          </div>
          <p className="mt-2 text-[10px] font-semibold text-[#BE123C]/80">
            Mutual Matches
          </p>
        </div>
      </div>
    );
  }

  if (slideId === 3) {
    return (
      <div className="relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F4FBF8] via-white to-[#F4DFF0] p-4">
        <div className="relative">
          <div className="h-24 w-24 overflow-hidden rounded-full border-4 border-white shadow-lg ring-4 ring-[#36B982]/30 sm:h-26 sm:w-26">
            <img
              src="/avatars/male-6.jpg"
              alt="Verified member avatar"
              className="h-full w-full object-cover"
            />
          </div>
          <span className="absolute -right-1 -bottom-1 flex h-8 w-8 items-center justify-center rounded-full border-3 border-white bg-[#36B982] text-white shadow-sm">
            <CheckCircle2 className="h-4.5 w-4.5" />
          </span>
        </div>

        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-[#36B982]/30 bg-white px-2.5 py-1 text-[10px] font-bold text-[#1D7A54] shadow-2xs">
            <ShieldCheck className="h-3 w-3" />
            Real face verified
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#E8D7F0] bg-white px-2.5 py-1 text-[10px] font-bold text-[#301B35] shadow-2xs">
            <Lock className="h-3 w-3 text-[#D978C7]" />
            Selfie never saved
          </span>
        </div>
      </div>
    );
  }

  if (slideId === 4) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-gradient-to-br from-[#FFF5F7] via-[#FDF7FC] to-[#F4DFF0] p-4">
        <div className="flex items-center justify-center gap-3">
          <img
            src="/avatars/male-3.jpg"
            alt="Matched member avatar"
            className="h-15 w-15 rounded-full border-3 border-white object-cover shadow-md ring-2 ring-[#D978C7]/40 sm:h-16 sm:w-16"
          />
          <span className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-[#FB7185] to-[#E11D48] px-2.5 py-1 text-[10px] font-bold text-white shadow-xs">
            <Heart className="h-3 w-3 fill-white" />
            Matched
          </span>
          <img
            src="/avatars/female-4.jpg"
            alt="Matched member avatar"
            className="h-15 w-15 rounded-full border-3 border-white object-cover shadow-md ring-2 ring-[#FB7185]/40 sm:h-16 sm:w-16"
          />
        </div>

        <div className="w-full max-w-[250px] space-y-1.5">
          <div className="w-fit rounded-2xl rounded-bl-sm border border-[#E8D7F0] bg-white px-3 py-1.5 text-[11px] font-medium text-[#301B35] shadow-2xs">
            Hey! Chai or coffee person?
          </div>
          <div className="ml-auto w-fit rounded-2xl rounded-br-sm bg-gradient-to-r from-[#E083CE] to-[#C85FB5] px-3 py-1.5 text-[11px] font-medium text-white shadow-2xs">
            Always chai, especially evenings!
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#FBF5FA] via-white to-[#FFE4E6]/60 p-4">
      <div className="relative flex h-32 w-32 items-center justify-center">
        <span className="absolute h-32 w-32 rounded-full border border-[#D978C7]/20" />
        <span className="absolute h-24 w-24 rounded-full border border-[#D978C7]/35" />
        <img
          src="/avatars/female-3.jpg"
          alt="Member location privacy avatar"
          className="relative z-10 h-16 w-16 rounded-full border-3 border-white object-cover shadow-md ring-4 ring-[#F4DFF0]"
        />
        <span className="absolute -top-1 z-20 inline-flex items-center gap-1 rounded-full border border-[#E8D7F0] bg-white px-2.5 py-0.5 text-[10px] font-bold text-[#301B35] shadow-xs">
          <MapPin className="h-3 w-3 text-[#D978C7]" />
          ~3 km away
        </span>
      </div>

      <div className="mt-2 flex flex-wrap justify-center gap-2">
        <span className="inline-flex items-center gap-1 rounded-full border border-[#E8D7F0] bg-white px-2.5 py-1 text-[10px] font-bold text-[#301B35] shadow-2xs">
          <Lock className="h-3 w-3 text-[#36B982]" />
          Exact GPS hidden
        </span>
        <span className="inline-flex items-center gap-1 rounded-full border border-[#FECDD3] bg-white px-2.5 py-1 text-[10px] font-bold text-[#BE123C] shadow-2xs">
          <ShieldCheck className="h-3 w-3" />
          Block &amp; Report
        </span>
      </div>
    </div>
  );
}

export function OnboardingTour() {
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const slide = TOUR_SLIDES[index];
  const Icon = slide.icon;
  const isLast = index === TOUR_SLIDES.length - 1;
  const progressPct = ((index + 1) / TOUR_SLIDES.length) * 100;

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(TOUR_STORAGE_KEY);
      if (saved !== null) {
        const parsed = Number(saved);
        if (
          Number.isInteger(parsed) &&
          parsed >= 0 &&
          parsed < TOUR_SLIDES.length
        ) {
          setIndex(parsed);
        }
      }
    } catch {
    }
  }, []);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(TOUR_STORAGE_KEY, String(index));
    } catch {
    }
  }, [index]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowRight") {
        setIndex((prev) => Math.min(TOUR_SLIDES.length - 1, prev + 1));
      } else if (e.key === "ArrowLeft") {
        setIndex((prev) => Math.max(0, prev - 1));
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  function goNext() {
    setIndex((prev) => Math.min(TOUR_SLIDES.length - 1, prev + 1));
  }

  function goPrev() {
    setIndex((prev) => Math.max(0, prev - 1));
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between px-4 pt-3 pb-4 sm:px-5 sm:py-5 md:max-w-lg">
      <header className="flex items-center justify-between gap-2">
        <FrienlyLogo size="md" />
        <div className="flex items-center gap-2">
          {!isLast && (
            <Link
              href="/auth"
              className="inline-flex min-h-[36px] items-center rounded-full px-3 text-xs font-semibold text-[#6D5E70] transition hover:bg-[#F4DFF0]/60 hover:text-[#301B35]"
            >
              Skip
            </Link>
          )}
          <Link
            href="/auth"
            className="inline-flex min-h-[36px] items-center rounded-full bg-[#D978C7] px-4 text-xs font-semibold text-white shadow-xs transition hover:opacity-95"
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
        className="my-2.5 flex flex-1 flex-col justify-center sm:my-3"
      >
        <div className="relative overflow-hidden rounded-[28px] border-2 border-[#E8D7F0] bg-gradient-to-b from-white via-[#FDF7FC] to-[#F4DFF0] p-3.5 shadow-[0_14px_34px_-16px_rgba(217,120,199,0.45)] sm:p-5">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-[#301B35] shadow-2xs">
              <Icon className="h-3.5 w-3.5 shrink-0 text-[#D978C7]" />
              <span className="truncate">{slide.badge}</span>
            </span>
            <span className="shrink-0 text-[11px] font-bold text-[#8A7C8D]">
              {index + 1} / {TOUR_SLIDES.length}
            </span>
          </div>

          <div
            className="mb-3 h-1.5 w-full overflow-hidden rounded-full bg-[#E8D7F0]/80"
            role="progressbar"
            aria-label="Onboarding progress"
            aria-valuemin={1}
            aria-valuemax={TOUR_SLIDES.length}
            aria-valuenow={index + 1}
          >
            <div
              style={{ width: `${progressPct}%` }}
              className="h-full rounded-full bg-gradient-to-r from-[#E083CE] to-[#B756A7] transition-all duration-300 motion-reduce:transition-none"
            />
          </div>

          <div className="relative mx-auto aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA]">
            <div key={slide.id} className="tour-fade-in h-full w-full">
              <SlideScene slideId={slide.id} />
            </div>
            {index > 0 && (
              <button
                type="button"
                aria-label="Previous slide"
                onClick={goPrev}
                className="absolute top-1/2 left-2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#301B35] shadow-sm backdrop-blur-xs transition hover:bg-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            )}
            {!isLast && (
              <button
                type="button"
                aria-label="Next slide"
                onClick={goNext}
                className="absolute top-1/2 right-2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-[#301B35] shadow-sm backdrop-blur-xs transition hover:bg-white"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            )}
          </div>

          <div
            key={slide.id}
            aria-live="polite"
            className="tour-fade-in mt-3.5 text-center"
          >
            <h1 className="text-lg leading-snug font-extrabold text-[#301B35] sm:text-xl">
              {slide.title}
            </h1>
            <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-[#6D5E70] sm:text-sm">
              {slide.description}
            </p>
            <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
              {slide.highlights.map((item) => (
                <span
                  key={item}
                  className="rounded-full border border-[#E8D7F0] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#301B35]"
                >
                  {item}
                </span>
              ))}
            </div>
          </div>

          <div
            className="mt-3.5 flex items-center justify-center gap-1.5"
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
                className={`h-2 rounded-full transition-all duration-200 motion-reduce:transition-none ${
                  idx === index
                    ? "w-6 bg-[#D978C7]"
                    : "w-2 bg-[#E8D7F0] hover:bg-[#D978C7]/50"
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-2 pb-[env(safe-area-inset-bottom)]">
        {isLast ? (
          <div className="space-y-2">
            <Link
              href="/auth?tab=register"
              className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#E083CE] to-[#C85FB5] py-3 text-sm font-semibold text-white shadow-[0_8px_22px_-6px_rgba(217,120,199,0.7)] transition hover:opacity-95"
            >
              Get Started
            </Link>
            <Link
              href="/auth"
              className="flex min-h-[42px] w-full items-center justify-center rounded-full border border-[#E8D7F0] bg-white py-2.5 text-xs font-semibold text-[#301B35] transition hover:border-[#D978C7]"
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
                className="min-h-[46px] rounded-full border border-[#E8D7F0] bg-white px-5 py-3 text-sm font-semibold text-[#301B35] transition hover:border-[#D978C7]"
              >
                Back
              </button>
            )}
            <button
              type="button"
              onClick={goNext}
              className="flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#E083CE] to-[#C85FB5] py-3 text-sm font-semibold text-white shadow-[0_8px_22px_-6px_rgba(217,120,199,0.7)] transition hover:opacity-95"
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
