"use client";

import { useId } from "react";
import Link from "next/link";
import { Check, Heart, Lock, Sparkles, Users } from "lucide-react";
import type { AppMode } from "@/types";

export function FrienlyLogo({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const gradId = useId();
  const iconDim =
    size === "lg"
      ? "h-11 w-11"
      : size === "sm"
        ? "h-8 w-8"
        : "h-9 w-9 sm:h-10 sm:w-10";
  const textSize =
    size === "lg"
      ? "text-2xl sm:text-[26px]"
      : size === "sm"
        ? "text-xl"
        : "text-[22px] sm:text-2xl";

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 128 128"
        fill="none"
        aria-hidden="true"
        className={`${iconDim} shrink-0 drop-shadow-xs`}
      >
        <defs>
          <linearGradient
            id={gradId}
            x1="12"
            y1="8"
            x2="118"
            y2="120"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stopColor="#E58CD5" />
            <stop offset="55%" stopColor="#D978C7" />
            <stop offset="100%" stopColor="#8E3D89" />
          </linearGradient>
        </defs>
        <rect width="128" height="128" rx="34" fill={`url(#${gradId})`} />
        <path
          d="M64 26C41.9 26 24 42.3 24 62.5C24 72.1 28.1 80.8 34.8 87.3L30.2 101.6C29.4 104 31.8 106.2 34.1 105.1L48.7 98.1C53.5 99.6 58.6 100.4 64 100.4C86.1 100.4 104 83.4 104 62.5C104 42.3 86.1 26 64 26Z"
          fill="#FFFFFF"
          fillOpacity="0.96"
        />
        <path
          d="M64 81.5C64 81.5 45.5 69.8 45.5 56.8C45.5 50.6 50.4 46 56.2 46C59.8 46 62.9 47.8 64 50.5C65.1 47.8 68.2 46 71.8 46C77.6 46 82.5 50.6 82.5 56.8C82.5 69.8 64 81.5 64 81.5Z"
          fill="#D978C7"
        />
        <circle
          cx="99"
          cy="29"
          r="10"
          fill="#36B982"
          stroke="#FFFFFF"
          strokeWidth="4"
        />
      </svg>
      <span className={`${textSize} leading-none font-extrabold tracking-tight`}>
        <span className="bg-gradient-to-r from-[#301B35] via-[#6D2A6C] to-[#B756A7] bg-clip-text text-transparent">
          Frien
        </span>
        <span className="text-[#D978C7]">ly</span>
      </span>
    </span>
  );
}

export function VerifiedBadge({ size = "sm" }: { size?: "sm" | "md" }) {
  const dim = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const icon = size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3";
  return (
    <span
      title="Verified profile"
      aria-label="Verified profile"
      className={`inline-flex ${dim} items-center justify-center rounded-full bg-[#36B982] text-white shadow-xs`}
    >
      <Check className={icon} strokeWidth={3} />
    </span>
  );
}

export function ModeSwitcher({
  mode,
  onChange,
}: {
  mode: AppMode;
  onChange: (mode: AppMode) => void;
}) {
  const isDating = mode === "dating";
  return (
    <div
      role="tablist"
      aria-label="Connection mode"
      className={`grid grid-cols-2 rounded-full border p-1 shadow-2xs transition-colors ${
        isDating
          ? "border-[#FECDD3] bg-[#FFE4E6]"
          : "border-[#E8D7F0]/80 bg-[#F4DFF0]"
      }`}
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === "friend"}
        onClick={() => onChange("friend")}
        className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all sm:px-4 sm:text-sm ${
          mode === "friend"
            ? "bg-white text-[#301B35] shadow-xs ring-1 ring-[#D978C7]/35"
            : "text-[#8A7C8D] hover:text-[#301B35]"
        }`}
      >
        <Users
          className={`h-3.5 w-3.5 ${
            mode === "friend" ? "text-[#D978C7]" : "text-[#8A7C8D]"
          }`}
        />
        Make Friends
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "dating"}
        onClick={() => onChange("dating")}
        className={`inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all sm:px-4 sm:text-sm ${
          mode === "dating"
            ? "bg-gradient-to-r from-[#FB7185] to-[#E11D48] text-white shadow-sm"
            : "text-[#8A7C8D] hover:text-[#301B35]"
        }`}
      >
        <Heart
          className={`h-3.5 w-3.5 ${
            mode === "dating" ? "fill-white text-white" : "text-[#8A7C8D]"
          }`}
        />
        Find a Date
      </button>
    </div>
  );
}

export function InterestChip({
  label,
  emoji,
  active,
  onClick,
}: {
  label: string;
  emoji?: string;
  active?: boolean;
  onClick?: () => void;
}) {
  const interactive = Boolean(onClick);
  const Tag = interactive ? "button" : "span";
  return (
    <Tag
      type={interactive ? "button" : undefined}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-medium transition-all ${
        active
          ? "border-[#D978C7] bg-[#D978C7] text-white shadow-xs"
          : "border-[#E8D7F0] bg-white text-[#301B35] hover:border-[#D978C7]/60"
      }`}
    >
      {emoji && <span>{emoji}</span>}
      <span>{label}</span>
    </Tag>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-[#E8D7F0] bg-white px-6 py-10 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F4DFF0] text-[#D978C7]">
        <Sparkles className="h-5 w-5" />
      </div>
      <h3 className="text-base font-semibold text-[#301B35]">{title}</h3>
      <p className="mt-1 max-w-xs text-sm text-[#8A7C8D]">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 rounded-full bg-[#D978C7] px-5 py-2 text-xs font-semibold text-white transition hover:opacity-90"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function AuthRequiredCard({
  title = "Sign in to Frienly",
  description = "Create a free 18+ account or sign in with Google/Email to see real people and chat.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-3xl border border-[#E8D7F0] bg-white px-6 py-12 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F4DFF0] text-[#D978C7]">
        <Lock className="h-5 w-5" />
      </div>
      <h2 className="text-lg font-bold text-[#301B35]">{title}</h2>
      <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#8A7C8D]">
        {description}
      </p>
      <Link
        href="/auth"
        className="mt-5 rounded-full bg-[#D978C7] px-6 py-2.5 text-xs font-semibold text-white shadow-xs"
      >
        Sign In / Create Account
      </Link>
    </div>
  );
}

export function LoadingSkeleton({
  count = 3,
  variant = "grid",
}: {
  count?: number;
  variant?: "grid" | "card";
}) {
  if (variant === "card") {
    return (
      <div className="space-y-3 rounded-[28px] border border-[#E8D7F0] bg-white p-5">
        <div className="mx-auto h-6 w-40 animate-pulse rounded-full bg-[#F4DFF0]" />
        <div className="mx-auto h-28 w-28 animate-pulse rounded-full bg-[#F4DFF0]" />
        <div className="mx-auto h-5 w-44 animate-pulse rounded-full bg-[#F4DFF0]" />
        <div className="mx-auto h-4 w-56 animate-pulse rounded-full bg-[#FBF5FA]" />
        <div className="h-11 w-full animate-pulse rounded-full bg-[#F4DFF0]" />
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="aspect-[3/4] animate-pulse rounded-[24px] bg-[#F4DFF0]"
        />
      ))}
    </div>
  );
}
