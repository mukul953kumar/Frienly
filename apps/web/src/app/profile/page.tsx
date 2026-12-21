"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Camera,
  CheckCircle2,
  Lock,
  LogOut,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { TopHeader } from "@/components/navigation";
import { LiveSelfieModal } from "@/components/selfie-modal";
import {
  InterestChip,
  LoadingSkeleton,
  VerifiedBadge,
} from "@/components/ui-primitives";
import { frienlyApi } from "@/lib/api";
import { useAppState } from "@/lib/app-state";
import { CARTOON_AVATARS, resolveAvatarUrl } from "@/lib/avatars";
import { DEFAULT_AVATAR, INTEREST_OPTIONS } from "@/lib/constants";

function computeAge(dob?: string) {
  if (!dob) return 18;
  const birth = new Date(dob);
  const now = new Date();
  let years = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    years--;
  }
  return years;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, authLoading, refreshUser, logout, showToast } = useAppState();
  const [saving, setSaving] = useState(false);
  const [selfieModalOpen, setSelfieModalOpen] = useState(false);
  const [age, setAge] = useState<number>(() => computeAge(user?.dob));
  const [displayName, setDisplayName] = useState(user?.profile?.displayName ?? "");
  const [dobInput, setDobInput] = useState(
    user?.dob ? new Date(user.dob).toISOString().slice(0, 10) : ""
  );
  const [city, setCity] = useState(user?.profile?.city ?? "");
  const [area, setArea] = useState(user?.profile?.area ?? "");
  const [friendInterestedIn, setFriendInterestedIn] = useState(
    user?.preferences?.friendInterestedIn?.[0] ?? "Everyone"
  );
  const [datingInterestedIn, setDatingInterestedIn] = useState(
    user?.preferences?.datingInterestedIn?.[0] ?? "Everyone"
  );
  const [bio, setBio] = useState(user?.profile?.bio ?? "");
  const [friendEnabled, setFriendEnabled] = useState(
    user?.modes?.friendEnabled ?? true
  );
  const [datingEnabled, setDatingEnabled] = useState(
    user?.modes?.datingEnabled ?? false
  );
  const [isPaused, setIsPaused] = useState(Boolean(user?.profile?.isPaused));
  const [interestSlugs, setInterestSlugs] = useState<string[]>(
    user?.interests?.map((i) => i.interest.slug) ?? []
  );
  const [livenessStatus, setLivenessStatus] = useState(
    user?.verification?.livenessStatus ?? "NONE"
  );
  const [verifiedGender, setVerifiedGender] = useState(
    user?.profile?.gender ?? "Pending"
  );
  const [selectedAvatarId, setSelectedAvatarId] = useState(
    user?.avatarId ?? ""
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [pwSaving, setPwSaving] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState("");
  const [emailOtpCooldown, setEmailOtpCooldown] = useState(0);
  const [emailSending, setEmailSending] = useState(false);
  const [emailVerifying, setEmailVerifying] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);

  useEffect(() => {
    if (emailOtpCooldown <= 0) return;
    const t = setTimeout(() => setEmailOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [emailOtpCooldown]);

  const loadProfile = useCallback(async () => {
    if (!user) return;
    setAge(computeAge(user.dob));
    setDisplayName(user.profile?.displayName ?? "");
    setDobInput(user.dob ? new Date(user.dob).toISOString().slice(0, 10) : "");
    setCity(user.profile?.city ?? "");
    setArea(user.profile?.area ?? "");
    setVerifiedGender(user.profile?.gender ?? "Pending");
    setSelectedAvatarId(user.avatarId ?? "");
    setFriendInterestedIn(user.preferences?.friendInterestedIn?.[0] ?? "Everyone");
    setDatingInterestedIn(user.preferences?.datingInterestedIn?.[0] ?? "Everyone");
    setBio(user.profile?.bio ?? "");
    setIsPaused(Boolean(user.profile?.isPaused));
    setFriendEnabled(user.modes?.friendEnabled ?? true);
    setDatingEnabled(user.modes?.datingEnabled ?? false);
    setInterestSlugs(user.interests?.map((i) => i.interest.slug) ?? []);
    setLivenessStatus(user.verification?.livenessStatus ?? "NONE");
  }, [user]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  if (!authLoading && !user) {
    const previewId = selectedAvatarId || "female-1";
    return (
      <div className="space-y-5 pb-8">
        <TopHeader title="Profile" showBrand={false} />

        <div className="space-y-4 px-4 md:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[#D978C7]/40 bg-[#F4DFF0]/60 p-3.5 text-xs">
            <div className="flex items-center gap-2 text-[#301B35]">
              <Lock className="h-4 w-4 shrink-0 text-[#D978C7]" />
              <span>
                <span className="font-bold">Preview Mode:</span> Create an account to verify via private AI selfie &amp; customize your character.
              </span>
            </div>
            <Link
              href="/auth"
              className="rounded-full bg-[#D978C7] px-4 py-1.5 text-[11px] font-semibold text-white"
            >
              Sign Up Free
            </Link>
          </div>

          <section className="flex items-center gap-4 rounded-3xl border border-[#E8D7F0] bg-white p-4">
            <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-[#D978C7] bg-[#F4DFF0]">
              <img
                src={resolveAvatarUrl(previewId) || DEFAULT_AVATAR}
                alt="Avatar preview"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#301B35]">
                Guest Preview
              </h2>
              <p className="text-xs text-[#6D5E70]">
                Pick a cartoon character below to preview how matches see you
              </p>
            </div>
          </section>

          <section className="space-y-3 rounded-3xl border border-[#E8D7F0] bg-white p-4">
            <div>
              <h3 className="text-sm font-bold text-[#301B35]">
                Inbuilt Cartoon Characters (Zero Photo Uploads)
              </h3>
              <p className="text-xs text-[#6D5E70]">
                Tap any character to preview. After AI selfie check, characters matching your verified gender unlock.
              </p>
            </div>
            <div className="grid grid-cols-4 gap-2.5">
              {[...CARTOON_AVATARS.slice(0, 4), ...CARTOON_AVATARS.slice(8, 12)].map((item) => {
                const active = previewId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedAvatarId(item.id)}
                    className={`flex flex-col items-center gap-1 rounded-2xl border p-2 transition ${
                      active
                        ? "border-[#D978C7] bg-[#F4DFF0]"
                        : "border-[#E8D7F0] bg-[#FBF5FA]"
                    }`}
                  >
                    <img
                      src={item.dataUrl}
                      alt={item.label}
                      className="h-12 w-12 rounded-full object-cover"
                    />
                    <span className="truncate text-[10px] font-semibold text-[#301B35]">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-2 rounded-3xl border border-[#E8D7F0] bg-white p-4 text-xs text-[#6D5E70]">
            <p className="flex items-center gap-1.5 text-sm font-bold text-[#301B35]">
              <ShieldCheck className="h-4 w-4 text-[#36B982]" />
              Privacy-First Verification
            </p>
            <p>
              Before opening the camera, Frienly asks your consent and explains that your live selfie is never stored or shown to anyone.
            </p>
            <Link
              href="/auth"
              className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-full bg-[#D978C7] py-2.5 text-xs font-semibold text-white"
            >
              Create Free Account to Unlock Profile
            </Link>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      <TopHeader
        title="Profile"
        showBrand={false}
        rightSlot={
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push("/auth");
            }}
            aria-label="Sign out"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8D7F0] bg-white text-[#301B35]"
          >
            <LogOut className="h-4 w-4" />
          </button>
        }
      />

      {authLoading ? (
        <div className="px-4 md:px-6">
          <LoadingSkeleton count={2} />
        </div>
      ) : (
        <div className="space-y-5 px-4 md:px-6">
          <section className="flex items-center gap-4 rounded-3xl border border-[#E8D7F0] bg-gradient-to-br from-white via-[#FBF5FA] to-[#F4DFF0] p-4 shadow-[0_10px_28px_-16px_rgba(217,120,199,0.45)]">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-[#D978C7] ring-4 ring-white shadow-sm">
              <img
                src={resolveAvatarUrl(selectedAvatarId) || DEFAULT_AVATAR}
                alt={displayName}
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-[#301B35]">
                  {displayName}, {age}
                </h2>
                {livenessStatus === "APPROVED" && <VerifiedBadge size="md" />}
              </div>
              <p className="text-xs text-[#8A7C8D]">
                {[area, city].filter(Boolean).join(", ") || "Add your city below"}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <span className="rounded-full bg-[#36B982]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#36B982]">
                  18+ Account
                </span>
                <span className="rounded-full bg-[#F4DFF0] px-2.5 py-0.5 text-[11px] font-semibold text-[#301B35]">
                  {livenessStatus === "APPROVED"
                    ? `AI Verified: ${verifiedGender}`
                    : "Selfie Verification Pending"}
                </span>
                {user?.email && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      user.verification?.emailVerified
                        ? "bg-[#36B982]/15 text-[#36B982]"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {user.verification?.emailVerified
                      ? "Email Verified"
                      : "Email Unverified"}
                  </span>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-3 rounded-3xl border border-[#E8D7F0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#301B35]">
                  AI Verified Gender
                </h3>
                <p className="text-xs text-[#8A7C8D]">
                  Gender can only be set or changed via live camera AI selfie.
                </p>
              </div>
              <span className="rounded-full bg-[#F4DFF0] px-3 py-1 text-xs font-bold text-[#301B35]">
                {livenessStatus === "APPROVED" ? verifiedGender : "Unverified"}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelfieModalOpen(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-[#D978C7] bg-[#FBF5FA] py-2.5 text-xs font-semibold text-[#301B35]"
            >
              <Camera className="h-4 w-4 text-[#D978C7]" />
              {livenessStatus === "APPROVED"
                ? "Update Gender via Live Selfie"
                : "Verify Gender via Live Selfie"}
            </button>
          </section>

          {user?.email && !user.verification?.emailVerified && (
            <section className="space-y-3 rounded-3xl border border-[#E8D7F0] bg-white p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#301B35]">
                    Verify Your Email
                  </h3>
                  <p className="text-xs text-[#8A7C8D]">
                    Confirm {user.email} with a 6-digit code via Resend.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={emailSending || emailOtpCooldown > 0}
                  onClick={async () => {
                    if (!user.email) return;
                    setEmailSending(true);
                    try {
                      const res = await frienlyApi.auth.sendEmailOtp(
                        user.email,
                        "VERIFY"
                      );
                      setEmailOtpCooldown(res.cooldownSeconds || 60);
                      showToast("Verification code sent to your email");
                    } catch (err) {
                      showToast(
                        err instanceof Error ? err.message : "Could not send code"
                      );
                    } finally {
                      setEmailSending(false);
                    }
                  }}
                  className="shrink-0 rounded-full border border-[#D978C7] bg-[#FBF5FA] px-3.5 py-1.5 text-xs font-semibold text-[#301B35] disabled:opacity-50"
                >
                  {emailSending
                    ? "Sending..."
                    : emailOtpCooldown > 0
                      ? `${emailOtpCooldown}s`
                      : "Send Code"}
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (emailOtpCode.length !== 6) {
                    showToast("Enter the 6-digit verification code");
                    return;
                  }
                  setEmailVerifying(true);
                  try {
                    await frienlyApi.auth.verifyEmailOtp(emailOtpCode);
                    setEmailOtpCode("");
                    await refreshUser();
                    showToast("Email verified");
                  } catch (err) {
                    showToast(
                      err instanceof Error ? err.message : "Verification failed"
                    );
                  } finally {
                    setEmailVerifying(false);
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={emailOtpCode}
                  onChange={(e) => setEmailOtpCode(e.target.value.replace(/\D/g, ""))}
                  placeholder="6-digit code"
                  className="min-w-0 flex-1 rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] px-3.5 py-2 text-sm tracking-widest text-[#301B35] outline-none focus:border-[#D978C7]"
                />
                <button
                  type="submit"
                  disabled={emailVerifying}
                  className="shrink-0 rounded-full bg-[#D978C7] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {emailVerifying ? "Verifying..." : "Verify"}
                </button>
              </form>
            </section>
          )}

          <section className="space-y-3 rounded-3xl border border-[#E8D7F0] bg-white p-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-[#301B35]">
                  Cartoon Character
                </h3>
                <p className="text-xs text-[#8A7C8D]">
                  Inbuilt character matching your verified gender (zero storage)
                </p>
              </div>
            </div>
            {livenessStatus === "APPROVED" &&
            (verifiedGender === "Man" || verifiedGender === "Woman") ? (
              <div className="grid grid-cols-4 gap-2.5">
                {CARTOON_AVATARS.filter((a) => a.gender === verifiedGender).map(
                  (item) => {
                    const active = selectedAvatarId === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={async () => {
                          setSelectedAvatarId(item.id);
                          try {
                            await frienlyApi.profiles.setAvatar(item.id);
                            void refreshUser(true);
                            showToast(`Character set: ${item.label}`);
                          } catch (err) {
                            showToast(
                              err instanceof Error ? err.message : "Could not set avatar"
                            );
                          }
                        }}
                        className={`flex flex-col items-center gap-1 rounded-2xl border p-2 transition ${
                          active
                            ? "border-[#D978C7] bg-[#F4DFF0]"
                            : "border-[#E8D7F0] bg-[#FBF5FA] hover:border-[#D978C7]/60"
                        }`}
                      >
                        <img
                          src={item.dataUrl}
                          alt={item.label}
                          className="h-14 w-14 rounded-full object-cover"
                        />
                        <span className="text-[10px] font-semibold text-[#301B35]">
                          {item.label}
                        </span>
                      </button>
                    );
                  }
                )}
              </div>
            ) : (
              <p className="rounded-2xl bg-[#FBF5FA] px-3.5 py-3 text-xs text-[#8A7C8D]">
                Complete AI Live Selfie above to unlock your cartoon characters.
              </p>
            )}
          </section>

          <section className="space-y-3 rounded-3xl border border-[#E8D7F0] bg-white p-4">
            <h3 className="text-sm font-bold text-[#301B35]">Mode Availability</h3>
            <label className="flex items-center justify-between rounded-2xl bg-[#FBF5FA] px-3.5 py-3">
              <div>
                <p className="text-sm font-semibold text-[#301B35]">Friend Mode</p>
                <p className="text-xs text-[#8A7C8D]">Discover genuine friendships</p>
              </div>
              <input
                type="checkbox"
                checked={friendEnabled}
                onChange={(e) => {
                  const next = e.target.checked;
                  if (!next && !datingEnabled) {
                    showToast("Keep at least one mode active");
                    return;
                  }
                  setFriendEnabled(next);
                  void frienlyApi.profiles
                    .updateModes({ friendEnabled: next, datingEnabled })
                    .then(() => refreshUser(true));
                }}
                className="h-4 w-4 accent-[#D978C7]"
              />
            </label>
            <label className="flex items-center justify-between rounded-2xl bg-[#FBF5FA] px-3.5 py-3">
              <div>
                <p className="text-sm font-semibold text-[#301B35]">Dating Mode</p>
                <p className="text-xs text-[#8A7C8D]">
                  Separate preferences & mutual likes
                </p>
              </div>
              <input
                type="checkbox"
                checked={datingEnabled}
                onChange={(e) => {
                  const next = e.target.checked;
                  if (!next && !friendEnabled) {
                    showToast("Keep at least one mode active");
                    return;
                  }
                  setDatingEnabled(next);
                  void frienlyApi.profiles
                    .updateModes({ friendEnabled, datingEnabled: next })
                    .then(() => refreshUser(true));
                }}
                className="h-4 w-4 accent-[#D978C7]"
              />
            </label>
          </section>

          <section className="space-y-3 rounded-3xl border border-[#E8D7F0] bg-white p-4">
            <h3 className="text-sm font-bold text-[#301B35]">Edit Profile</h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="flex items-center justify-between gap-1">
                  <label htmlFor="name-input" className="text-xs font-semibold text-[#8A7C8D]">
                    Display Name
                  </label>
                  <span className="text-[10px] font-semibold text-[#D978C7]">
                    {user?.profile?.nameEditedAt ? "Locked (used)" : "1-time edit"}
                  </span>
                </div>
                <input
                  id="name-input"
                  type="text"
                  minLength={2}
                  maxLength={50}
                  disabled={Boolean(user?.profile?.nameEditedAt)}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] px-3.5 py-2.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7] disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>
              <div>
                <div className="flex items-center justify-between gap-1">
                  <label htmlFor="dob-input" className="text-xs font-semibold text-[#8A7C8D]">
                    Date of Birth (Age {dobInput ? computeAge(dobInput) : age})
                  </label>
                  <span className="text-[10px] font-semibold text-[#D978C7]">
                    {user?.profile?.dobEditedAt ? "Locked (used)" : "1-time edit"}
                  </span>
                </div>
                <input
                  id="dob-input"
                  type="date"
                  disabled={Boolean(user?.profile?.dobEditedAt)}
                  value={dobInput}
                  onChange={(e) => setDobInput(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] px-3.5 py-2.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7] disabled:cursor-not-allowed disabled:opacity-60"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="city-input" className="text-xs font-semibold text-[#8A7C8D]">
                  City
                </label>
                <input
                  id="city-input"
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Bengaluru"
                  className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] px-3.5 py-2.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
                />
              </div>
              <div>
                <label htmlFor="area-input" className="text-xs font-semibold text-[#8A7C8D]">
                  Area
                </label>
                <input
                  id="area-input"
                  type="text"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Indiranagar"
                  className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] px-3.5 py-2.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="friend-pref" className="text-xs font-semibold text-[#8A7C8D]">
                  Friends With
                </label>
                <select
                  id="friend-pref"
                  value={friendInterestedIn}
                  onChange={(e) => setFriendInterestedIn(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] px-3 py-2.5 text-sm text-[#301B35]"
                >
                  <option value="Everyone">Everyone</option>
                  <option value="Women">Women</option>
                  <option value="Men">Men</option>
                </select>
              </div>
              <div>
                <label htmlFor="dating-pref" className="text-xs font-semibold text-[#8A7C8D]">
                  Dating Interested In
                </label>
                <select
                  id="dating-pref"
                  value={datingInterestedIn}
                  onChange={(e) => setDatingInterestedIn(e.target.value)}
                  className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] px-3 py-2.5 text-sm text-[#301B35]"
                >
                  <option value="Everyone">Everyone</option>
                  <option value="Women">Women</option>
                  <option value="Men">Men</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="bio-input" className="text-xs font-semibold text-[#8A7C8D]">
                Bio
              </label>
              <textarea
                id="bio-input"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] p-3.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
              />
            </div>
            <div>
              <p className="mb-2 text-xs font-semibold text-[#8A7C8D]">Interests</p>
              <div className="flex flex-wrap gap-2">
                {INTEREST_OPTIONS.map((item) => (
                  <InterestChip
                    key={item.slug}
                    label={item.label}
                    emoji={item.emoji}
                    active={interestSlugs.includes(item.slug)}
                    onClick={() =>
                      setInterestSlugs((prev) =>
                        prev.includes(item.slug)
                          ? prev.filter((s) => s !== item.slug)
                          : [...prev, item.slug]
                      )
                    }
                  />
                ))}
              </div>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                setSaving(true);
                try {
                  const chosen = INTEREST_OPTIONS.filter((i) =>
                    interestSlugs.includes(i.slug)
                  );
                  const originalName = user?.profile?.displayName ?? "";
                  const originalDob = user?.dob
                    ? new Date(user.dob).toISOString().slice(0, 10)
                    : "";
                  const nameChanged =
                    !user?.profile?.nameEditedAt &&
                    displayName.trim().length >= 2 &&
                    displayName.trim() !== originalName;
                  const dobChanged =
                    !user?.profile?.dobEditedAt &&
                    Boolean(dobInput) &&
                    dobInput !== originalDob;

                  if (dobChanged) {
                    const nextAge = computeAge(dobInput);
                    if (nextAge < 18 || nextAge > 100) {
                      showToast("Age must be between 18 and 100");
                      setSaving(false);
                      return;
                    }
                  }

                  await Promise.all([
                    frienlyApi.profiles.updateMe({
                      bio,
                      city,
                      area,
                      ...(nameChanged ? { displayName: displayName.trim() } : {}),
                      ...(dobChanged ? { dob: dobInput } : {}),
                    }),
                    frienlyApi.profiles.updatePreferences({
                      friendInterestedIn: [friendInterestedIn],
                      datingInterestedIn: [datingInterestedIn],
                    }),
                    frienlyApi.profiles.updateInterests(chosen),
                  ]);
                  await refreshUser(true);
                  showToast("Profile saved");
                } catch (err) {
                  showToast(err instanceof Error ? err.message : "Save failed");
                } finally {
                  setSaving(false);
                }
              }}
              className="w-full rounded-full bg-[#D978C7] py-3 text-sm font-semibold text-white disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </section>

          <section className="space-y-3 rounded-3xl border border-[#E8D7F0] bg-white p-4">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#301B35]">
              <ShieldCheck className="h-4.5 w-4.5 text-[#36B982]" />
              Verification & Safety Centre
            </h3>
            <div className="flex items-center justify-between rounded-2xl bg-[#FBF5FA] px-3.5 py-2.5 text-xs text-[#301B35]">
              <span>Live Selfie Liveness</span>
              {livenessStatus === "APPROVED" ? (
                <span className="inline-flex items-center gap-1 font-semibold text-[#36B982]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified ({verifiedGender})
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelfieModalOpen(true)}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 font-semibold text-[#D978C7] shadow-xs"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Verify Now
                </button>
              )}
            </div>

            <label className="flex items-center justify-between rounded-2xl border border-[#E8D7F0] px-3.5 py-3">
              <span className="flex items-center gap-2 text-xs font-semibold text-[#301B35]">
                <Lock className="h-4 w-4 text-[#8A7C8D]" />
                Pause profile from discovery
              </span>
              <input
                type="checkbox"
                checked={isPaused}
                onChange={async (e) => {
                  const paused = e.target.checked;
                  setIsPaused(paused);
                  await frienlyApi.profiles.updateMe({ isPaused: paused });
                  showToast(paused ? "Profile paused" : "Profile active");
                }}
                className="h-4 w-4 accent-[#D978C7]"
              />
            </label>

            <div className="flex flex-wrap gap-2 pt-1">
              {user && user.role !== "USER" && (
                <Link
                  href="/admin"
                  className="rounded-full border border-[#E8D7F0] px-4 py-2 text-xs font-semibold text-[#301B35]"
                >
                  Admin Console
                </Link>
              )}
              <Link
                href="/safety"
                className="rounded-full border border-[#E8D7F0] px-4 py-2 text-xs font-semibold text-[#301B35]"
              >
                Safety Centre
              </Link>
              <Link
                href="/privacy"
                className="rounded-full border border-[#E8D7F0] px-4 py-2 text-xs font-semibold text-[#301B35]"
              >
                Privacy Policy
              </Link>
              <button
                type="button"
                onClick={() => setDeleteConfirm(true)}
                className="inline-flex items-center gap-1 rounded-full border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Account
              </button>
            </div>
          </section>

          <section className="space-y-3 rounded-3xl border border-[#E8D7F0] bg-white p-4">
            <h3 className="text-sm font-bold text-[#301B35]">
              Account Password
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (newPassword.length < 8) {
                  showToast("New password must be at least 8 characters");
                  return;
                }
                setPwSaving(true);
                try {
                  await frienlyApi.auth.changePassword({
                    ...(currentPassword ? { currentPassword } : {}),
                    newPassword,
                  });
                  setCurrentPassword("");
                  setNewPassword("");
                  showToast("Password updated");
                } catch (err) {
                  showToast(
                    err instanceof Error
                      ? err.message
                      : "Could not update password"
                  );
                } finally {
                  setPwSaving(false);
                }
              }}
              className="space-y-2.5"
            >
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Current password (skip if Google account)"
                className="w-full rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] px-3.5 py-2.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
              />
              <input
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 characters)"
                className="w-full rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] px-3.5 py-2.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
              />
              <button
                type="submit"
                disabled={pwSaving}
                className="w-full rounded-full border border-[#D978C7] bg-[#FBF5FA] py-2.5 text-xs font-semibold text-[#301B35] disabled:opacity-60"
              >
                {pwSaving ? "Updating..." : "Update Password"}
              </button>
            </form>
          </section>
        </div>
      )}

      <LiveSelfieModal
        open={selfieModalOpen}
        onClose={() => setSelfieModalOpen(false)}
      />

      {deleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#301B35]/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-xl">
            <h3 className="text-base font-bold text-[#301B35]">Delete account?</h3>
            <p className="mt-1 text-xs text-[#8A7C8D]">
              This deactivates your profile and revokes all active sessions.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirm(false)}
                className="flex-1 rounded-full border border-[#E8D7F0] py-2.5 text-xs font-semibold text-[#301B35]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await frienlyApi.profiles.deleteMe();
                  setDeleteConfirm(false);
                  await refreshUser();
                  router.push("/auth");
                }}
                className="flex-1 rounded-full bg-rose-600 py-2.5 text-xs font-semibold text-white"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
