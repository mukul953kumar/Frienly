"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Flag,
  Heart,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  PauseCircle,
  Radio,
  Share2,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserPlus,
  Users,
  WifiOff,
  X,
} from "lucide-react";
import { TopHeader } from "@/components/navigation";
import { OnboardingTour } from "@/components/onboarding-tour";
import { LiveSelfieModal } from "@/components/selfie-modal";
import { FilterSheet } from "@/components/sheets";
import {
  EmptyState,
  InterestChip,
  LoadingSkeleton,
  ModeSwitcher,
  VerifiedBadge,
} from "@/components/ui-primitives";
import { frienlyApi } from "@/lib/api";
import { useAppState } from "@/lib/app-state";
import { resolveAvatarUrl } from "@/lib/avatars";
import { DEFAULT_AVATAR } from "@/lib/constants";
import { flashTabNotice, playMatchChime } from "@/lib/notify";
import { getChatSocket } from "@/lib/socket";
import type { DiscoveryCandidate, DiscoveryFilters } from "@/types";

export default function SmartMatchHomePage() {
  const router = useRouter();
  const {
    user,
    authLoading,
    refreshUser,
    refreshChats,
    mode,
    setMode,
    filters,
    setFilters,
    connections,
    incomingRequests,
    conversations,
    showToast,
    setCelebrationMatch,
  } = useAppState();
  const [filterOpen, setFilterOpen] = useState(false);
  const [selfieModalOpen, setSelfieModalOpen] = useState(false);
  const [phase, setPhase] = useState<
    | "idle"
    | "scanning"
    | "live_opening"
    | "result"
    | "empty"
    | "no_active_users"
    | "error"
    | "mode_off"
  >("idle");
  const [scanProgress, setScanProgress] = useState(0);
  const [matchPick, setMatchPick] = useState<DiscoveryCandidate | null>(null);
  const [liveConversationId, setLiveConversationId] = useState<string | null>(
    null
  );
  const [matchError, setMatchError] = useState<string | null>(null);
  const [excludedIds, setExcludedIds] = useState<string[]>([]);
  const [busyAction, setBusyAction] = useState(false);
  const [gpsState, setGpsState] = useState<
    "idle" | "locating" | "saved" | "denied" | "unavailable"
  >("idle");
  const [gpsMessage, setGpsMessage] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(true);
  const [onlineUsersCount, setOnlineUsersCount] = useState<number | null>(null);
  const [liveQueueCount, setLiveQueueCount] = useState<number>(0);
  const [widerCount, setWiderCount] = useState(0);
  const [keepWaitingLive, setKeepWaitingLive] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const liveResolvedRef = useRef(false);
  const autoMatchedRef = useRef(false);

  const rawModePref =
    filters.interestedIn ??
    (mode === "friend"
      ? user?.preferences?.friendInterestedIn?.[0]
      : user?.preferences?.datingInterestedIn?.[0]);
  const activeGenderPref =
    rawModePref?.trim().toLowerCase() === "women"
      ? "Women"
      : rawModePref?.trim().toLowerCase() === "men"
        ? "Men"
        : "Everyone";

  function stopTimers() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      stopTimers();
      getChatSocket().emit("smartmatch:leave");
      setPhase((prev) => (prev === "scanning" ? "idle" : prev));
    };
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const syncPresence = () => {
      void frienlyApi.discover
        .presence()
        .then((res) => {
          setOnlineUsersCount(res.onlineCount);
          setLiveQueueCount(res.liveQueueCount);
        })
        .catch(() => {});
    };
    syncPresence();
    const presenceTimer = setInterval(syncPresence, 20_000);

    return () => {
      clearInterval(presenceTimer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  function readStoredSkips(uid: string | undefined, targetMode: "friend" | "dating") {
    if (typeof window === "undefined" || !uid) return [] as string[];
    try {
      const raw = window.sessionStorage.getItem(`frienly_skip_${uid}_${targetMode}`);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      return Array.isArray(parsed)
        ? parsed.filter((id): id is string => typeof id === "string").slice(-50)
        : [];
    } catch {
      return [];
    }
  }

  function rememberSkippedId(
    id: string,
    targetMode: "friend" | "dating" = mode,
    baseList?: string[]
  ) {
    const source = baseList ?? excludedIds;
    const next = Array.from(new Set([...source, id])).slice(-50);
    setExcludedIds(next);
    if (typeof window !== "undefined" && user?.id) {
      try {
        window.sessionStorage.setItem(
          `frienly_skip_${user.id}_${targetMode}`,
          JSON.stringify(next)
        );
      } catch {
      }
    }
    return next;
  }

  function resetSkippedIds() {
    setExcludedIds([]);
    if (typeof window !== "undefined" && user?.id) {
      try {
        window.sessionStorage.removeItem(`frienly_skip_${user.id}_${mode}`);
      } catch {
      }
    }
  }

  useEffect(() => {
    stopTimers();
    getChatSocket().emit("smartmatch:leave");
    setPhase("idle");
    setMatchPick(null);
    setLiveConversationId(null);
    setMatchError(null);
    setWiderCount(0);
    setKeepWaitingLive(false);
    setExcludedIds(readStoredSkips(user?.id, mode));
  }, [mode, user?.id]);

  useEffect(() => {
    const socket = getChatSocket();

    const onLiveMatched = (payload: {
      conversationId: string;
      mode: string;
      pick: DiscoveryCandidate;
    }) => {
      liveResolvedRef.current = true;
      stopTimers();
      setScanProgress(100);
      setMatchPick(payload.pick);
      setLiveConversationId(payload.conversationId);
      setPhase("live_opening");
      void refreshChats();
      playMatchChime();
      flashTabNotice(`Matched with ${payload.pick.displayName}!`);
      showToast(`Live match with ${payload.pick.displayName}! Opening chat...`);
      setTimeout(() => {
        router.push(`/chats?thread=${payload.conversationId}`);
      }, 250);
    };

    const onPresenceUpdate = (payload: {
      onlineCount: number;
      liveQueueCount: number;
    }) => {
      setOnlineUsersCount(payload.onlineCount);
      setLiveQueueCount(payload.liveQueueCount);
    };

    socket.on("smartmatch:live_matched", onLiveMatched);
    socket.on("presence:update", onPresenceUpdate);

    return () => {
      stopTimers();
      socket.emit("smartmatch:leave");
      socket.off("smartmatch:live_matched", onLiveMatched);
      socket.off("presence:update", onPresenceUpdate);
    };
  }, [refreshChats, router, showToast]);

  async function runFallbackSmartMatch(
    nextExclude: string[],
    activeFilters: DiscoveryFilters = filters,
    recyclePasses = false
  ) {
    try {
      const targetPref = activeFilters.interestedIn ?? activeGenderPref;
      const qs = new URLSearchParams({
        ageMin: String(activeFilters.ageMin),
        ageMax: String(activeFilters.ageMax),
        maxDistanceKm: String(activeFilters.maxDistanceKm),
        interestedIn: targetPref,
        ...(activeFilters.verifiedOnly ? { verifiedOnly: "true" } : {}),
        ...(recyclePasses ? { recyclePasses: "true" } : {}),
        ...(nextExclude.length > 0 ? { exclude: nextExclude.join(",") } : {}),
      }).toString();

      const res = await frienlyApi.discover.smartMatch(mode, qs);
      if (typeof res.onlineCount === "number") {
        setOnlineUsersCount(res.onlineCount);
      }
      if (typeof res.liveQueueCount === "number") {
        setLiveQueueCount(res.liveQueueCount);
      }
      setWiderCount(res.widerAvailableCount ?? 0);
      if (liveResolvedRef.current) return;
      if (!res.pick) {
        const atMaxRange =
          (activeFilters.maxDistanceKm === 0 ||
            activeFilters.maxDistanceKm >= 50) &&
          activeFilters.ageMin <= 18 &&
          activeFilters.ageMax >= 99 &&
          !activeFilters.verifiedOnly;
        setPhase(atMaxRange ? "no_active_users" : "empty");
        return;
      }
      setMatchPick(res.pick);
      setPhase("result");
    } catch (err) {
      if (liveResolvedRef.current) return;
      const msg = err instanceof Error ? err.message : "Smart Match failed";
      if (msg.toLowerCase().includes("selfie")) {
        setPhase("idle");
        setSelfieModalOpen(true);
      } else if (msg.toLowerCase().includes("mode")) {
        setPhase("mode_off");
      } else {
        setMatchError(msg);
        setPhase("error");
      }
    }
  }

  function startSmartMatch(
    nextExclude: string[] = excludedIds,
    skipVerifyCheck = false,
    overrideFilters?: DiscoveryFilters,
    waitForever = false
  ) {
    if (phase === "scanning") return;
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setIsOnline(false);
      showToast("You appear to be offline");
      return;
    }
    if (!skipVerifyCheck && user?.verification?.livenessStatus !== "APPROVED") {
      setSelfieModalOpen(true);
      return;
    }
    const activeFilters = overrideFilters ?? filters;
    const targetPref = activeFilters.interestedIn ?? activeGenderPref;
    stopTimers();
    liveResolvedRef.current = false;
    setMatchPick(null);
    setLiveConversationId(null);
    setMatchError(null);
    setWiderCount(0);
    setKeepWaitingLive(waitForever);
    setPhase("scanning");
    setScanProgress(8);

    const socket = getChatSocket();
    if (!socket.connected) {
      socket.connect();
    }

    socket.emit(
      "smartmatch:join",
      {
        mode,
        ageMin: activeFilters.ageMin,
        ageMax: activeFilters.ageMax,
        interestedIn: [targetPref],
        excludeIds: nextExclude,
      },
      (ack?: { error?: string; message?: string }) => {
        if (ack?.error === "VERIFICATION_REQUIRED") {
          liveResolvedRef.current = true;
          stopTimers();
          setPhase("idle");
          setSelfieModalOpen(true);
        } else if (ack?.error === "MODE_DISABLED") {
          liveResolvedRef.current = true;
          stopTimers();
          setPhase("mode_off");
        } else if (ack?.error) {
          liveResolvedRef.current = true;
          stopTimers();
          setMatchError(ack.message ?? "Could not start Smart Match");
          setPhase("error");
        }
      }
    );

    let pct = 4;
    timerRef.current = setInterval(() => {
      if (liveResolvedRef.current) {
        stopTimers();
        return;
      }
      if (waitForever) {
        pct = Math.min(92, pct + 4);
        setScanProgress(pct);
        return;
      }
      pct = Math.min(100, pct + 3);
      setScanProgress(pct);
      if (pct >= 100) {
        stopTimers();
        socket.emit("smartmatch:leave");
        void runFallbackSmartMatch(nextExclude, activeFilters);
      }
    }, 250);
  }

  useEffect(() => {
    if (authLoading || !user || autoMatchedRef.current) return;
    const params = new URLSearchParams(window.location.search);
    const autoMode = params.get("autoMatch");
    if (autoMode !== "friend" && autoMode !== "dating") return;
    autoMatchedRef.current = true;
    const skipPeerId = params.get("skip");
    if (autoMode !== mode) {
      setMode(autoMode);
    }
    const stored = readStoredSkips(user.id, autoMode);
    const nextList = skipPeerId
      ? rememberSkippedId(skipPeerId, autoMode, stored)
      : stored;
    router.replace("/");
    const timer = setTimeout(() => {
      startSmartMatch(nextList, false);
    }, 80);
    return () => clearTimeout(timer);
  });

  function handleShareLocation() {
    if (gpsState === "locating") return;
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsState("unavailable");
      setGpsMessage("GPS is unavailable on this browser. You can set your city in Profile.");
      return;
    }
    setGpsState("locating");
    setGpsMessage(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          await frienlyApi.discover.updateLocation({
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
            city: user?.profile?.city ?? "",
            area: user?.profile?.area ?? "",
            sharingEnabled: true,
          });
          setGpsState("saved");
          setGpsMessage(null);
          showToast("Approximate location updated");
        } catch (err) {
          setGpsState("unavailable");
          setGpsMessage(
            err instanceof Error ? err.message : "Could not save location"
          );
        }
      },
      (err) => {
        if (err.code === 1) {
          setGpsState("denied");
          setGpsMessage(
            "Location permission denied. Enable GPS in browser settings or set your city in Profile."
          );
        } else {
          setGpsState("unavailable");
          setGpsMessage(
            "Unable to fetch GPS right now. Try again or set your city in Profile."
          );
        }
      },
      { timeout: 10_000, maximumAge: 60_000 }
    );
  }

  function applyAndPersistFilters(next: DiscoveryFilters) {
    const prevPref = activeGenderPref;
    setFilters(next);
    if (next.interestedIn && next.interestedIn !== prevPref) {
      resetSkippedIds();
    }
    if (user) {
      const genderPatch = next.interestedIn
        ? mode === "friend"
          ? { friendInterestedIn: [next.interestedIn] }
          : { datingInterestedIn: [next.interestedIn] }
        : {};
      void frienlyApi.profiles
        .updatePreferences({
          ageMin: next.ageMin,
          ageMax: next.ageMax,
          maxDistanceKm: next.maxDistanceKm,
          ...genderPatch,
        })
        .then(() => refreshUser(true))
        .catch(() => {});
    }
  }

  async function handleConnectOrLike() {
    if (!matchPick || busyAction) return;
    const peerAvatar =
      resolveAvatarUrl(matchPick.avatarId) ||
      matchPick.photos[0] ||
      DEFAULT_AVATAR;

    setBusyAction(true);
    try {
      if (mode === "friend") {
        if (matchPick.incomingRequestId) {
          const res = await frienlyApi.friends.respond(
            matchPick.incomingRequestId,
            "ACCEPT"
          );
          void refreshChats();
          if (res.conversationId) {
            playMatchChime();
            flashTabNotice(`Connected with ${matchPick.displayName}!`);
            showToast(`Connected with ${matchPick.displayName}! Opening chat...`);
            rememberSkippedId(matchPick.id);
            setPhase("idle");
            setMatchPick(null);
            router.push(`/chats?thread=${res.conversationId}`);
            return;
          }
          showToast(`Connected with ${matchPick.displayName}!`);
        } else {
          await frienlyApi.friends.sendRequest(matchPick.id);
          showToast(`Friend request sent to ${matchPick.displayName}`);
        }
      } else {
        const res = await frienlyApi.dating.likeOrPass(matchPick.id, false);
        if (res.matched) {
          void refreshChats();
          if (res.conversationId) {
            playMatchChime();
            flashTabNotice(`Matched with ${matchPick.displayName}!`);
            showToast(
              `It's a match with ${matchPick.displayName}! Opening chat...`
            );
            rememberSkippedId(matchPick.id);
            setPhase("idle");
            setMatchPick(null);
            router.push(`/chats?thread=${res.conversationId}`);
            return;
          }
          setCelebrationMatch({
            name: matchPick.displayName,
            photo: peerAvatar,
            conversationId: res.conversationId,
          });
        } else {
          showToast(`Match request sent to ${matchPick.displayName}`);
        }
      }
      rememberSkippedId(matchPick.id);
      setPhase("idle");
      setMatchPick(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Action failed";
      showToast(message);
      if (
        message.toLowerCase().includes("unavailable") ||
        message.toLowerCase().includes("not available")
      ) {
        rememberSkippedId(matchPick.id);
        setPhase("idle");
        setMatchPick(null);
      }
    } finally {
      setBusyAction(false);
    }
  }

  async function handlePass() {
    if (!matchPick || busyAction) return;
    setBusyAction(true);
    try {
      if (mode === "dating") {
        await frienlyApi.dating.likeOrPass(matchPick.id, true);
      }
      const nextEx = rememberSkippedId(matchPick.id);
      startSmartMatch(nextEx);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Skip failed");
    } finally {
      setBusyAction(false);
    }
  }

  const userInterests = user?.interests?.map((i) => i.interest) ?? [];
  const isIdentityVerified = user?.verification?.livenessStatus === "APPROVED";
  const isPaused = Boolean(user?.profile?.isPaused);
  const myAvatarUrl = user
    ? resolveAvatarUrl(user.avatarId) || user.photos?.[0]?.url || DEFAULT_AVATAR
    : resolveAvatarUrl("female-1") || DEFAULT_AVATAR;
  const pickAvatarUrl = matchPick
    ? resolveAvatarUrl(matchPick.avatarId) ||
      matchPick.photos[0] ||
      DEFAULT_AVATAR
    : DEFAULT_AVATAR;
  const expandedDistance =
    filters.maxDistanceKm < 25 ? 25 : Math.min(50, filters.maxDistanceKm + 25);
  const isDating = mode === "dating";

  if (authLoading) {
    return (
      <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-4">
        <LoadingSkeleton variant="card" />
      </div>
    );
  }

  if (!user) {
    return <OnboardingTour />;
  }

  return (
    <div className="flex min-h-[calc(100dvh-5.25rem)] flex-col gap-2.5 md:min-h-0">
      <TopHeader />

      <section className="space-y-2 px-3.5 sm:px-4 md:px-6">
        <ModeSwitcher mode={mode} onChange={setMode} />

        {(user || !authLoading) && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                if (!user) {
                  showToast("Create a free account to enable location matching");
                  router.push("/auth");
                  return;
                }
                handleShareLocation();
              }}
              disabled={gpsState === "locating"}
              aria-label="Update approximate GPS location"
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition sm:text-xs ${
                gpsState === "saved"
                  ? "border-[#36B982]/40 bg-[#36B982]/10 text-[#1D7A54]"
                  : gpsState === "denied" || gpsState === "unavailable"
                    ? "border-amber-200 bg-amber-50 text-amber-800"
                    : isDating
                      ? "border-[#FECDD3] bg-white text-[#301B35]"
                      : "border-[#E8D7F0] bg-white text-[#301B35]"
              }`}
            >
              {gpsState === "locating" ? (
                <Loader2
                  className={`h-3.5 w-3.5 animate-spin ${
                    isDating ? "text-[#E11D48]" : "text-[#D978C7]"
                  }`}
                />
              ) : gpsState === "saved" ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-[#36B982]" />
              ) : (
                <Navigation
                  className={`h-3.5 w-3.5 ${
                    isDating ? "text-[#E11D48]" : "text-[#D978C7]"
                  }`}
                />
              )}
              <span>
                {gpsState === "locating"
                  ? "Updating..."
                  : gpsState === "saved"
                    ? "GPS Saved"
                    : gpsState === "denied" || gpsState === "unavailable"
                      ? "Enable GPS"
                      : "Update GPS"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setFilterOpen(true)}
              aria-label="Open gender, age, and distance filters"
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border bg-white px-3 py-1 text-[11px] font-semibold text-[#301B35] sm:text-xs ${
                isDating ? "border-[#FECDD3]" : "border-[#E8D7F0]"
              }`}
            >
              <SlidersHorizontal
                className={`h-3.5 w-3.5 ${
                  isDating ? "text-[#E11D48]" : "text-[#D978C7]"
                }`}
              />
              <span>
                <span className={isDating ? "text-[#E11D48]" : "text-[#D978C7]"}>
                  {activeGenderPref}
                </span>
                {" • "}
                {filters.ageMin <= 18 && filters.ageMax >= 99
                  ? "Any age"
                  : `${filters.ageMin}–${filters.ageMax} yrs`}
                {" • "}
                {filters.maxDistanceKm === 0
                  ? "Any km"
                  : `${filters.maxDistanceKm} km`}
              </span>
            </button>
          </div>
        )}

        {(gpsState === "denied" || gpsState === "unavailable") && gpsMessage && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-900"
          >
            <span className="flex-1 leading-snug">{gpsMessage}</span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleShareLocation}
                className="rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-amber-900 shadow-xs"
              >
                Retry GPS
              </button>
              <Link
                href="/profile"
                className="rounded-full bg-amber-900/10 px-3 py-1 text-[11px] font-semibold text-amber-900"
              >
                Set City
              </Link>
            </div>
          </div>
        )}
      </section>

      <section className="flex flex-1 flex-col space-y-2.5 px-3.5 sm:px-4 md:px-6">
        {!isOnline ? (
          <div className="flex flex-col items-center justify-center rounded-[28px] border border-[#E8D7F0] bg-white px-5 py-9 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <WifiOff className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-[#301B35]">
              You&apos;re offline
            </h2>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#6D5E70]">
              Check your internet connection to find live matches and chat.
            </p>
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== "undefined") {
                  setIsOnline(navigator.onLine);
                  if (navigator.onLine) showToast("Back online");
                }
              }}
              className="mt-4 min-h-[42px] rounded-full bg-[#D978C7] px-6 py-2 text-xs font-semibold text-white"
            >
              Retry Connection
            </button>
          </div>
        ) : authLoading ? (
          <LoadingSkeleton variant="card" />
        ) : !user ? (
          <div className="flex flex-1 flex-col gap-2.5">
            <div className="relative flex flex-1 flex-col justify-center overflow-hidden rounded-[28px] border-2 border-[#E8D7F0] bg-gradient-to-b from-white via-[#FDF7FC] to-[#F6E1F2] px-4 py-3.5 text-center shadow-[0_14px_34px_-16px_rgba(217,120,199,0.5)] sm:p-4">
              <div className="pointer-events-none absolute -top-12 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-[#D978C7]/15 blur-2xl" />
              <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#301B35] shadow-xs">
                  <ShieldCheck className="h-3 w-3 text-[#36B982]" />
                  AI Verified Community
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#D978C7] shadow-xs">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#36B982]" />
                  {onlineUsersCount !== null && onlineUsersCount > 0
                    ? `${onlineUsersCount} online now`
                    : "100% Free • Preview Mode"}
                </span>
              </div>

              <div className="relative mx-auto flex h-28 w-44 items-center justify-center">
                <div className="absolute h-26 w-26 animate-pulse rounded-full border border-[#D978C7]/35" />
                <div className="absolute h-20 w-20 rounded-full border border-[#D978C7]/50" />
                <div className="absolute top-4 left-2 h-8 w-8 overflow-hidden rounded-full border-2 border-white bg-[#F4DFF0] opacity-85 shadow-sm">
                  <img
                    src={resolveAvatarUrl("female-2") || DEFAULT_AVATAR}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="absolute right-2 bottom-4 h-8 w-8 overflow-hidden rounded-full border-2 border-white bg-[#E8D7F0] opacity-85 shadow-sm">
                  <img
                    src={resolveAvatarUrl("male-2") || DEFAULT_AVATAR}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="relative z-10 h-16 w-16 overflow-hidden rounded-full border-3 border-white bg-[#F4DFF0] shadow-md ring-4 ring-[#D978C7]/30">
                  <img
                    src={myAvatarUrl}
                    alt="Frienly avatar preview"
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="absolute top-1.5 right-10 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-[#E58CD5] to-[#B756A7] text-white shadow-xs">
                  <Sparkles className="h-3 w-3" />
                </span>
                <span className="absolute bottom-1.5 left-10 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#D978C7] shadow-xs">
                  {mode === "friend" ? (
                    <UserPlus className="h-3 w-3" />
                  ) : (
                    <Heart className="h-3 w-3 fill-[#D978C7]" />
                  )}
                </span>
              </div>

              <h1 className="mt-1.5 text-base font-extrabold text-[#301B35] sm:text-lg">
                {mode === "friend" ? "Smart Friend Match" : "Smart Dating Match"}
              </h1>
              <p className="mx-auto mt-0.5 max-w-xs text-[11px] leading-snug text-[#6D5E70]">
                Find someone compatible and start chatting.
              </p>

              <Link
                href="/auth"
                className="mt-2.5 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-[#D978C7] py-2.5 text-sm font-semibold text-white shadow-sm transition hover:opacity-95"
              >
                <Sparkles className="h-4 w-4" />
                Sign Up Free to Start Smart Match
              </Link>
              <p className="mt-1.5 text-[10px] text-[#6D5E70]">
                Explore the tabs below — sign up in 30s to unlock live matching.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/matches"
                className="flex items-center gap-2.5 rounded-2xl border border-[#E8D7F0] bg-white p-2.5 transition hover:border-[#D978C7]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F4DFF0] text-[#D978C7]">
                  <Users className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#301B35]">
                    Matches
                  </p>
                  <p className="truncate text-[10px] text-[#6D5E70]">
                    Preview →
                  </p>
                </div>
              </Link>

              <Link
                href="/chats"
                className="flex items-center gap-2.5 rounded-2xl border border-[#E8D7F0] bg-white p-2.5 transition hover:border-[#D978C7]"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#E8D7F0] text-[#301B35]">
                  <MessageCircle className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#301B35]">
                    Live Chat
                  </p>
                  <p className="truncate text-[10px] text-[#6D5E70]">
                    Preview →
                  </p>
                </div>
              </Link>
            </div>

            <div className="rounded-2xl border border-[#E8D7F0] bg-white px-3.5 py-2.5 text-[11px] text-[#6D5E70]">
              <p className="flex items-center gap-1.5 font-semibold text-[#301B35]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-[#36B982]" />
                Private AI selfie verification • Cartoon avatars • Zero paywalls
              </p>
            </div>
          </div>
        ) : phase === "mode_off" ? (
          <EmptyState
            title={`${mode === "friend" ? "Make Friends" : "Find a Date"} is turned off`}
            description="Enable this mode on your profile to get Smart Matches here."
            actionLabel={`Enable ${mode === "friend" ? "Make Friends" : "Find a Date"}`}
            onAction={async () => {
              await frienlyApi.profiles.updateModes({
                friendEnabled:
                  mode === "friend" ? true : Boolean(user.modes?.friendEnabled),
                datingEnabled:
                  mode === "dating" ? true : Boolean(user.modes?.datingEnabled),
              });
              await refreshUser(true);
              startSmartMatch([]);
            }}
          />
        ) : phase === "error" ? (
          <div className="flex flex-col items-center justify-center rounded-[28px] border border-[#E8D7F0] bg-white px-5 py-8 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-[#301B35]">
              Could not load matches
            </h2>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#6D5E70]">
              {matchError ?? "Something went wrong while searching. Please try again."}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => startSmartMatch([])}
                className="min-h-[40px] rounded-full bg-[#D978C7] px-5 py-2 text-xs font-semibold text-white"
              >
                Retry
              </button>
              <button
                type="button"
                onClick={() => setPhase("idle")}
                className="min-h-[40px] rounded-full border border-[#E8D7F0] px-5 py-2 text-xs font-semibold text-[#301B35]"
              >
                Back
              </button>
            </div>
          </div>
        ) : phase === "no_active_users" ? (
          <div className="flex flex-col items-center justify-center rounded-[28px] border border-[#E8D7F0] bg-white px-5 py-8 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F4DFF0] text-[#D978C7]">
              <Users className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-[#301B35]">
              No active {activeGenderPref === "Everyone" ? "users" : activeGenderPref.toLowerCase()} available right now
            </h2>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#6D5E70]">
              Everyone matching {activeGenderPref} in this mode has already been seen or is offline. You can wait in the live queue or review skipped profiles.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => startSmartMatch([], false, undefined, true)}
                className="min-h-[40px] rounded-full bg-[#D978C7] px-5 py-2 text-xs font-semibold text-white"
              >
                Wait in Live Queue
              </button>
              <button
                type="button"
                onClick={() => {
                  resetSkippedIds();
                  setPhase("scanning");
                  setScanProgress(60);
                  void runFallbackSmartMatch([], filters, true);
                }}
                className="min-h-[40px] rounded-full border border-[#D978C7] bg-[#F4DFF0]/60 px-4 py-2 text-xs font-semibold text-[#301B35]"
              >
                See Passed Again
              </button>
              <button
                type="button"
                onClick={() => setFilterOpen(true)}
                className="min-h-[40px] rounded-full border border-[#E8D7F0] px-4 py-2 text-xs font-semibold text-[#301B35]"
              >
                Change Filters
              </button>
            </div>
          </div>
        ) : phase === "empty" ? (
          <div className="flex flex-col items-center justify-center rounded-[28px] border border-[#E8D7F0] bg-white px-5 py-8 text-center">
            <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-[#F4DFF0] text-[#D978C7]">
              <MapPin className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-[#301B35]">
              {widerCount > 0 && filters.maxDistanceKm > 0
                ? `${widerCount} compatible ${widerCount === 1 ? "person" : "people"} found further away`
                : "No matches nearby right now."}
            </h2>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#6D5E70]">
              {widerCount > 0 && filters.maxDistanceKm > 0
                ? `Matches for ${activeGenderPref} are ready outside ${filters.maxDistanceKm} km. Expand distance or wait live.`
                : `Try widening your distance or wait in live queue for ${activeGenderPref}.`}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {filters.maxDistanceKm > 0 && filters.maxDistanceKm < 50 && (
                <button
                  type="button"
                  onClick={() => {
                    const next: DiscoveryFilters = {
                      ...filters,
                      maxDistanceKm: expandedDistance,
                    };
                    applyAndPersistFilters(next);
                    resetSkippedIds();
                    startSmartMatch([], false, next);
                  }}
                  className="min-h-[40px] rounded-full bg-[#D978C7] px-4 py-2 text-xs font-semibold text-white"
                >
                  Expand to {expandedDistance} km
                </button>
              )}
              {filters.maxDistanceKm > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const next: DiscoveryFilters = {
                      ...filters,
                      maxDistanceKm: 0,
                    };
                    applyAndPersistFilters(next);
                    resetSkippedIds();
                    startSmartMatch([], false, next);
                  }}
                  className="min-h-[40px] rounded-full border border-[#D978C7] bg-[#F4DFF0]/60 px-4 py-2 text-xs font-semibold text-[#301B35]"
                >
                  Any Distance
                </button>
              )}
              <button
                type="button"
                onClick={() => startSmartMatch([], false, undefined, true)}
                className="min-h-[40px] rounded-full border border-[#E8D7F0] bg-[#FBF5FA] px-4 py-2 text-xs font-semibold text-[#301B35]"
              >
                Wait Live
              </button>
              <button
                type="button"
                onClick={() => setFilterOpen(true)}
                className="min-h-[40px] rounded-full border border-[#E8D7F0] px-4 py-2 text-xs font-semibold text-[#301B35]"
              >
                Filters
              </button>
            </div>
          </div>
        ) : phase === "scanning" || phase === "live_opening" || phase === "result" ? (
          <div
            className={`relative mx-auto max-w-md overflow-hidden rounded-[28px] border-2 bg-gradient-to-b p-4 shadow-sm transition-colors sm:p-5 ${
              isDating
                ? "border-[#FECDD3] from-white via-[#FFF5F7] to-[#FFE4E6] shadow-[0_14px_34px_-16px_rgba(244,63,94,0.35)]"
                : "border-[#E8D7F0] from-white via-[#FDF7FC] to-[#F4DFF0] shadow-[0_14px_34px_-16px_rgba(217,120,199,0.45)]"
            }`}
          >
            <div
              className={`pointer-events-none absolute -top-16 left-1/2 h-44 w-44 -translate-x-1/2 rounded-full blur-3xl ${
                isDating ? "bg-[#FB7185]/25" : "bg-[#D978C7]/20"
              }`}
            />

            {phase === "scanning" && (
              <div className="relative z-10 mb-3 flex items-center justify-center">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-[11px] font-bold shadow-2xs ${
                    isDating ? "text-[#BE123C]" : "text-[#7A3573]"
                  }`}
                >
                  <span className="relative flex h-2 w-2">
                    <span
                      className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                        isDating ? "bg-[#E11D48]" : "bg-[#D978C7]"
                      }`}
                    />
                    <span
                      className={`relative inline-flex h-2 w-2 rounded-full ${
                        isDating ? "bg-[#E11D48]" : "bg-[#D978C7]"
                      }`}
                    />
                  </span>
                  {isDating ? "Live Date Radar" : "Live Friend Radar"}
                </span>
              </div>
            )}

            {phase === "live_opening" && (
              <div className="relative z-10 mb-3 flex justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#36B982]/15 px-3 py-1 text-[11px] font-bold text-[#1D7A54]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[#36B982]" />
                  Live Match Found! Opening chat...
                </span>
              </div>
            )}

            <div className="relative z-10 flex items-center justify-center gap-2.5 sm:gap-4">
              <div className="flex min-w-0 flex-col items-center">
                <div className="relative flex h-20 w-20 items-center justify-center sm:h-22 sm:w-22">
                  {phase === "scanning" && (
                    <span
                      className={`absolute inset-0 animate-ping rounded-full border-2 opacity-40 motion-reduce:animate-none ${
                        isDating ? "border-[#FB7185]" : "border-[#D978C7]"
                      }`}
                    />
                  )}
                  <div
                    className={`relative h-16 w-16 overflow-hidden rounded-full border-4 p-0.5 shadow-md sm:h-20 sm:w-20 ${
                      isDating
                        ? "border-[#F43F5E] bg-[#FFE4E6]"
                        : "border-[#D978C7] bg-[#F4DFF0]"
                    }`}
                  >
                    <img
                      src={myAvatarUrl}
                      alt={user.profile?.displayName ?? "You"}
                      className="h-full w-full rounded-full object-cover"
                    />
                  </div>
                </div>
                <span className="mt-1 max-w-[84px] truncate text-xs font-bold text-[#301B35]">
                  {user.profile?.displayName ?? "You"}
                </span>
              </div>

              <div className="flex w-20 flex-col items-center gap-1.5 sm:w-24">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-full shadow-xs ${
                    isDating
                      ? "bg-[#FFE4E6] text-[#E11D48] ring-2 ring-[#FB7185]/30"
                      : "bg-[#F4DFF0] text-[#D978C7] ring-2 ring-[#D978C7]/30"
                  }`}
                >
                  {isDating ? (
                    <Heart
                      className={`h-4 w-4 ${
                        phase !== "scanning"
                          ? "fill-[#E11D48]"
                          : "animate-pulse fill-[#FB7185]/60"
                      }`}
                    />
                  ) : (
                    <Sparkles
                      className={`h-4 w-4 ${
                        phase === "scanning" ? "animate-pulse" : ""
                      }`}
                    />
                  )}
                </div>
                <div
                  className={`h-2.5 w-full overflow-hidden rounded-full shadow-inner ${
                    isDating ? "bg-[#FFE4E6]" : "bg-[#F4DFF0]"
                  }`}
                >
                  <div
                    style={{ width: `${scanProgress}%` }}
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-200 ${
                      isDating
                        ? "from-[#FB7185] via-[#E11D48] to-[#9F1239]"
                        : "from-[#E083CE] via-[#C85FB5] to-[#6D2A6C]"
                    }`}
                  />
                </div>
                <span
                  className={`text-[11px] font-extrabold ${
                    isDating ? "text-[#E11D48]" : "text-[#B756A7]"
                  }`}
                >
                  {phase !== "scanning" && matchPick?.compatibilityScore
                    ? `${matchPick.compatibilityScore}% Match`
                    : `${scanProgress}%`}
                </span>
              </div>

              <div className="flex min-w-0 flex-col items-center">
                <div className="relative flex h-20 w-20 items-center justify-center sm:h-22 sm:w-22">
                  {phase === "scanning" && (
                    <span
                      style={{ animationDelay: "350ms" }}
                      className={`absolute inset-0 animate-ping rounded-full border-2 opacity-35 motion-reduce:animate-none ${
                        isDating ? "border-[#FB7185]" : "border-[#D978C7]"
                      }`}
                    />
                  )}
                  <div
                    className={`relative h-16 w-16 overflow-hidden rounded-full border-4 p-0.5 shadow-md transition-all sm:h-20 sm:w-20 ${
                      isDating ? "bg-[#FFE4E6]" : "bg-[#F4DFF0]"
                    } ${
                      phase !== "scanning"
                        ? "border-[#36B982]"
                        : isDating
                          ? "border-[#FDA4AF]"
                          : "border-[#D978C7]/60"
                    }`}
                  >
                    <img
                      src={phase !== "scanning" ? pickAvatarUrl : DEFAULT_AVATAR}
                      alt={
                        phase !== "scanning" && matchPick
                          ? matchPick.displayName
                          : "Searching"
                      }
                      className={`h-full w-full rounded-full object-cover ${
                        phase === "scanning" ? "blur-[3px] opacity-70" : ""
                      }`}
                    />
                  </div>
                </div>
                <span className="mt-1 max-w-[92px] truncate text-xs font-bold text-[#301B35]">
                  {phase !== "scanning" && matchPick
                    ? `${matchPick.displayName}, ${matchPick.age}`
                    : "Finding..."}
                </span>
              </div>
            </div>

            {phase === "scanning" || phase === "live_opening" || !matchPick ? (
              <div className="relative z-10 mt-4 rounded-2xl border border-white/80 bg-white/85 p-4 text-center shadow-2xs backdrop-blur-xs">
                <p className="text-sm font-bold text-[#301B35]">
                  {phase === "live_opening"
                    ? `Matched live with ${matchPick?.displayName}!`
                    : isDating
                      ? "Finding your best date match..."
                      : "Finding your best friend match..."}
                </p>
                <p className="mt-1 text-[11px] font-medium text-[#6D5E70]">
                  {phase === "live_opening"
                    ? "Opening your direct chat now."
                    : keepWaitingLive
                      ? `Staying live in queue for ${activeGenderPref} • Compatible users notified`
                      : scanProgress < 35
                        ? liveQueueCount > 1
                          ? `Live queue active (${liveQueueCount} searching right now)`
                          : `Scanning live online queue...`
                        : scanProgress < 75
                          ? `Notifying compatible online ${activeGenderPref.toLowerCase()}...`
                          : `Ranking verified ${activeGenderPref} profiles nearby...`}
                </p>

                {phase === "scanning" && (
                  <div className="mt-2.5 flex flex-wrap justify-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        isDating
                          ? "bg-[#FFE4E6] text-[#BE123C]"
                          : "bg-[#F4DFF0] text-[#7A3573]"
                      }`}
                    >
                      {activeGenderPref}
                    </span>
                    <span className="rounded-full bg-[#FBF5FA] px-2.5 py-0.5 text-[10px] font-semibold text-[#6D5E70]">
                      {filters.ageMin <= 18 && filters.ageMax >= 99
                        ? "Any age"
                        : `${filters.ageMin}–${filters.ageMax} yrs`}
                    </span>
                    <span className="rounded-full bg-[#FBF5FA] px-2.5 py-0.5 text-[10px] font-semibold text-[#6D5E70]">
                      {filters.maxDistanceKm === 0
                        ? "Any km"
                        : `${filters.maxDistanceKm} km`}
                    </span>
                  </div>
                )}

                {phase === "live_opening" && liveConversationId && (
                  <button
                    type="button"
                    onClick={() =>
                      router.push(`/chats?thread=${liveConversationId}`)
                    }
                    className={`mt-3 min-h-[40px] rounded-full bg-gradient-to-r px-5 py-2 text-xs font-semibold text-white shadow-sm ${
                      isDating
                        ? "from-[#FB7185] to-[#E11D48]"
                        : "from-[#E083CE] to-[#C85FB5]"
                    }`}
                  >
                    Open Chat Now
                  </button>
                )}
                {phase === "scanning" && (
                  <div className="mt-3.5 flex flex-wrap justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        stopTimers();
                        setKeepWaitingLive(false);
                        getChatSocket().emit("smartmatch:leave");
                        void runFallbackSmartMatch(excludedIds, filters);
                      }}
                      className={`min-h-[38px] rounded-full bg-gradient-to-r px-5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:opacity-95 ${
                        isDating
                          ? "from-[#FB7185] to-[#E11D48]"
                          : "from-[#E083CE] to-[#C85FB5]"
                      }`}
                    >
                      Show Profiles Now
                    </button>
                    <button
                      type="button"
                      aria-label="Cancel smart match"
                      onClick={() => {
                        stopTimers();
                        setKeepWaitingLive(false);
                        getChatSocket().emit("smartmatch:leave");
                        setPhase("idle");
                      }}
                      className={`min-h-[38px] rounded-full border bg-white px-5 py-1.5 text-xs font-semibold text-[#301B35] transition ${
                        isDating
                          ? "border-[#FECDD3] hover:bg-[#FFF5F7]"
                          : "border-[#E8D7F0] hover:bg-[#FBF5FA]"
                      }`}
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3.5">
                <div
                  className={`relative flex flex-col items-center rounded-3xl bg-gradient-to-br p-4 text-center shadow-2xs ${
                    isDating
                      ? "from-[#FFF5F7] via-[#FFEBEF] to-[#FFE4E6]"
                      : "from-[#FBF5FA] via-[#F9ECF7] to-[#F4DFF0]"
                  }`}
                >
                  <div className="relative">
                    <div
                      className={`h-24 w-24 overflow-hidden rounded-full border-4 border-white shadow-md ring-2 ${
                        isDating ? "ring-[#FB7185]/40" : "ring-[#D978C7]/30"
                      }`}
                    >
                      <img
                        src={pickAvatarUrl}
                        alt={matchPick.displayName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    {matchPick.compatibilityScore && (
                      <span
                        className={`absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-gradient-to-r px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs ${
                          isDating
                            ? "from-[#FB7185] to-[#E11D48]"
                            : "from-[#D978C7] to-[#B756A7]"
                        }`}
                      >
                        {matchPick.compatibilityScore}% Match
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-center gap-1.5">
                    <h2 className="text-lg font-bold text-[#301B35]">
                      {matchPick.displayName}, {matchPick.age}
                    </h2>
                    {matchPick.verified && <VerifiedBadge size="md" />}
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-[#6D5E70]">
                    <MapPin className="h-3.5 w-3.5 text-[#D978C7]" />
                    {[matchPick.area, matchPick.city].filter(Boolean).join(", ") ||
                      "Nearby"}
                    {matchPick.distanceKm !== null
                      ? ` • ~${matchPick.distanceKm} km away`
                      : ""}
                  </p>
                  <span
                    className={`mt-2 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-semibold shadow-2xs ${
                      matchPick.isOnline ? "text-[#1D7A54]" : "text-[#6D5E70]"
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        matchPick.isOnline ? "bg-[#36B982]" : "bg-[#D978C7]/60"
                      }`}
                    />
                    {matchPick.activityLabel ?? "Active recently"} • Send a request to connect
                  </span>
                </div>

                {matchPick.bio && (
                  <div className="rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA]/70 px-3.5 py-2.5">
                    <p className="text-[10px] font-bold tracking-wide text-[#8A7C8D] uppercase">
                      About {matchPick.displayName}
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#301B35]">
                      {matchPick.bio}
                    </p>
                  </div>
                )}

                {matchPick.interests.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {matchPick.interests.map((item) => (
                      <InterestChip
                        key={item.id}
                        label={item.label}
                        emoji={item.emoji}
                      />
                    ))}
                  </div>
                )}

                {matchPick.reasons.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[10px] font-bold tracking-wide text-[#8A7C8D] uppercase">
                      Why you matched
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {matchPick.reasons.map((reason) => (
                        <span
                          key={reason}
                          className="rounded-full bg-[#F4DFF0] px-2.5 py-1 text-[11px] font-semibold text-[#301B35]"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handlePass()}
                    aria-label="Skip match"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E8D7F0] text-[#6D5E70] hover:bg-[#FBF5FA]"
                  >
                    <X className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => {
                      const nextEx = rememberSkippedId(matchPick.id);
                      startSmartMatch(nextEx);
                    }}
                    className="min-h-[44px] rounded-full border border-[#E8D7F0] px-4 py-2.5 text-xs font-semibold text-[#301B35]"
                  >
                    Next
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleConnectOrLike()}
                    className={`flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full px-3 py-2.5 text-xs font-semibold text-white disabled:opacity-60 ${
                      isDating
                        ? "bg-gradient-to-r from-[#FB7185] to-[#E11D48]"
                        : "bg-[#D978C7]"
                    }`}
                  >
                    {busyAction ? (
                      "Sending..."
                    ) : mode === "friend" ? (
                      <>
                        <UserPlus className="h-4 w-4 shrink-0" />
                        <span className="truncate">
                          {matchPick.incomingRequestId
                            ? "Accept Friend Request"
                            : "Send Friend Request"}
                        </span>
                      </>
                    ) : (
                      <>
                        <Heart className="h-4 w-4 shrink-0" />
                        <span className="truncate">Send Match Request</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex justify-between border-t border-[#E8D7F0] pt-2.5 text-xs font-medium text-[#6D5E70]">
                  <button
                    type="button"
                    onClick={async () => {
                      await frienlyApi.safety.report(matchPick.id, "Safety review");
                      showToast("Report submitted");
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 hover:text-[#301B35]"
                  >
                    <Flag className="h-3.5 w-3.5" />
                    Report
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await frienlyApi.safety.block(matchPick.id);
                      showToast(`${matchPick.displayName} blocked`);
                      rememberSkippedId(matchPick.id);
                      setPhase("idle");
                      setMatchPick(null);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-rose-600"
                  >
                    <ShieldBan className="h-3.5 w-3.5" />
                    Block
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex flex-1 flex-col gap-2.5">
            <div
              className={`relative flex flex-1 flex-col justify-center overflow-hidden rounded-[28px] border-2 bg-gradient-to-b px-4 py-3.5 text-center transition-colors sm:p-4 ${
                isDating
                  ? "border-[#FECDD3] from-white via-[#FFF5F7] to-[#FFE4E6] shadow-[0_14px_34px_-16px_rgba(244,63,94,0.35)]"
                  : "border-[#E8D7F0] from-white via-[#FDF7FC] to-[#F6E1F2] shadow-[0_14px_34px_-16px_rgba(217,120,199,0.5)]"
              }`}
            >
              <div
                className={`pointer-events-none absolute -top-12 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full blur-2xl ${
                  isDating ? "bg-[#FB7185]/20" : "bg-[#D978C7]/15"
                }`}
              />
              <div className="mb-2 flex flex-wrap items-center justify-center gap-1.5">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold shadow-xs ${
                    isDating
                      ? "bg-[#FFE4E6] text-[#BE123C]"
                      : "bg-[#F4DFF0] text-[#7A3573]"
                  }`}
                >
                  {isDating ? (
                    <Heart className="h-3 w-3 fill-[#E11D48] text-[#E11D48]" />
                  ) : (
                    <Users className="h-3 w-3 text-[#D978C7]" />
                  )}
                  {isDating ? "Dating Mode" : "Friend Mode"}
                </span>
                {isIdentityVerified ? (
                  <>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#301B35] shadow-xs">
                      <ShieldCheck className="h-3 w-3 text-[#36B982]" />
                      Identity Verified
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#301B35] shadow-xs">
                      {isPaused ? (
                        <PauseCircle className="h-3 w-3 text-amber-600" />
                      ) : (
                        <Radio className="h-3 w-3 text-[#36B982]" />
                      )}
                      {isPaused ? "Profile Paused" : "Ready to Match"}
                    </span>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSelfieModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-0.5 text-[10px] font-semibold text-amber-900 shadow-xs"
                  >
                    <ShieldAlert className="h-3 w-3 text-amber-600" />
                    Verify Identity via Live Selfie
                  </button>
                )}
              </div>

              <div className="relative mx-auto flex h-28 w-44 items-center justify-center">
                <div
                  className={`absolute h-26 w-26 animate-pulse rounded-full border ${
                    isDating ? "border-[#FB7185]/40" : "border-[#D978C7]/35"
                  }`}
                />
                <div
                  className={`absolute h-20 w-20 rounded-full border ${
                    isDating ? "border-[#F43F5E]/55" : "border-[#D978C7]/50"
                  }`}
                />
                <div
                  className={`absolute top-4 left-2 h-8 w-8 overflow-hidden rounded-full border-2 border-white opacity-85 shadow-sm ${
                    isDating ? "bg-[#FFE4E6]" : "bg-[#F4DFF0]"
                  }`}
                >
                  <img
                    src={resolveAvatarUrl("female-2") || DEFAULT_AVATAR}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div
                  className={`absolute right-2 bottom-4 h-8 w-8 overflow-hidden rounded-full border-2 border-white opacity-85 shadow-sm ${
                    isDating ? "bg-[#FECDD3]" : "bg-[#E8D7F0]"
                  }`}
                >
                  <img
                    src={resolveAvatarUrl("male-2") || DEFAULT_AVATAR}
                    alt=""
                    aria-hidden="true"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div
                  className={`relative z-10 h-16 w-16 overflow-hidden rounded-full border-3 border-white shadow-md ring-4 ${
                    isDating
                      ? "bg-[#FFE4E6] ring-[#FB7185]/35"
                      : "bg-[#F4DFF0] ring-[#D978C7]/30"
                  }`}
                >
                  <img
                    src={myAvatarUrl}
                    alt={user.profile?.displayName ?? "You"}
                    className="h-full w-full object-cover"
                  />
                </div>
                <span
                  className={`absolute top-1.5 right-10 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br text-white shadow-xs ${
                    isDating
                      ? "from-[#FB7185] to-[#E11D48]"
                      : "from-[#E58CD5] to-[#B756A7]"
                  }`}
                >
                  {isDating ? (
                    <Heart className="h-3 w-3 fill-white" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                </span>
                <span
                  className={`absolute bottom-1.5 left-10 z-20 flex h-6 w-6 items-center justify-center rounded-full bg-white shadow-xs ${
                    isDating ? "text-[#E11D48]" : "text-[#D978C7]"
                  }`}
                >
                  {mode === "friend" ? (
                    <UserPlus className="h-3 w-3" />
                  ) : (
                    <Sparkles className="h-3 w-3" />
                  )}
                </span>
              </div>

              <h1 className="mt-1.5 text-base font-extrabold text-[#301B35] sm:text-lg">
                {isDating ? "Find Your Date Match" : "Smart Friend Match"}
              </h1>
              <p className="mx-auto mt-0.5 max-w-xs text-[11px] leading-snug text-[#6D5E70]">
                {isDating
                  ? "Discover genuine romantic connections near you."
                  : "Find compatible people to chat and hang out."}
              </p>

              <button
                type="button"
                disabled={!isOnline}
                onClick={() => startSmartMatch()}
                className={`mt-2.5 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r py-2.5 text-sm font-semibold text-white transition hover:opacity-95 active:scale-[0.99] disabled:opacity-50 ${
                  isDating
                    ? "from-[#FB7185] to-[#E11D48] shadow-[0_8px_22px_-6px_rgba(225,29,72,0.55)]"
                    : "from-[#E083CE] to-[#C85FB5] shadow-[0_8px_22px_-6px_rgba(217,120,199,0.7)]"
                }`}
              >
                {isDating ? (
                  <Heart className="h-4 w-4 fill-white" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {isDating ? "Start Date Match" : "Start Friend Match"}
              </button>
              <div className="mt-2 inline-flex self-center items-center justify-center gap-2 rounded-full bg-white/85 px-3 py-1 text-[11px] font-semibold text-[#301B35] shadow-xs">
                <span className="relative flex h-2 w-2 shrink-0">
                  {(onlineUsersCount ?? 0) > 0 && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#36B982] opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      (onlineUsersCount ?? 0) > 0 ? "bg-[#36B982]" : "bg-[#D978C7]"
                    }`}
                  />
                </span>
                <span>
                  {onlineUsersCount === null
                    ? "Checking live status..."
                    : liveQueueCount > 0
                      ? `${onlineUsersCount} online • ${liveQueueCount} in live queue`
                      : onlineUsersCount > 1
                        ? `${onlineUsersCount} users online now`
                        : onlineUsersCount === 1
                          ? "1 online (you) • Recently active profiles ready"
                          : "0 in live queue • Recently active profiles ready"}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[10px] text-[#6D5E70]">
                <span>Growing community • Best live match hours: 7–11 PM</span>
                <button
                  type="button"
                  onClick={async () => {
                    const shareUrl = "https://www.frienly.xyz";
                    try {
                      if (typeof navigator !== "undefined" && navigator.share) {
                        await navigator.share({
                          title: "Frienly",
                          text: "Join me on Frienly to meet verified people for friends and dating.",
                          url: shareUrl,
                        });
                        return;
                      }
                    } catch {
                    }
                    try {
                      await navigator.clipboard.writeText(shareUrl);
                      showToast("Invite link copied!");
                    } catch {
                      showToast(shareUrl);
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-bold shadow-2xs transition ${
                    isDating
                      ? "text-[#E11D48] hover:bg-[#FFE4E6]"
                      : "text-[#B756A7] hover:bg-[#F4DFF0]"
                  }`}
                >
                  <Share2 className="h-3 w-3" />
                  Share
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                href="/matches"
                className={`flex items-center justify-between gap-2 rounded-2xl border bg-gradient-to-br p-3 shadow-2xs transition ${
                  isDating
                    ? "border-[#FECDD3] from-white to-[#FFF1F2] hover:border-[#E11D48]"
                    : "border-[#E8D7F0] from-white to-[#FDF4FB] hover:border-[#D978C7]"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${
                      isDating
                        ? "bg-[#FFE4E6] text-[#E11D48]"
                        : "bg-[#F4DFF0] text-[#D978C7]"
                    }`}
                  >
                    {isDating ? (
                      <Heart className="h-4 w-4 fill-[#E11D48]" />
                    ) : (
                      <Users className="h-4 w-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm leading-tight font-extrabold text-[#301B35]">
                      {connections.length}
                    </p>
                    <p className="truncate text-[11px] font-medium text-[#6D5E70]">
                      Matches
                    </p>
                  </div>
                </div>
                {incomingRequests.length > 0 ? (
                  <span className="shrink-0 rounded-full bg-[#D978C7] px-2 py-0.5 text-[10px] font-bold text-white">
                    {incomingRequests.length} new
                  </span>
                ) : (
                  <span className="text-xs font-bold text-[#D978C7]">→</span>
                )}
              </Link>

              <Link
                href="/chats"
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#E8D7F0] bg-gradient-to-br from-white to-[#F7F1FC] p-3 shadow-2xs transition hover:border-[#D978C7]"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-[#E8D7F0] text-[#301B35]">
                    <MessageCircle className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm leading-tight font-extrabold text-[#301B35]">
                      {conversations.length}
                    </p>
                    <p className="truncate text-[11px] font-medium text-[#6D5E70]">
                      Saved Chats
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold text-[#8A7C8D]">→</span>
              </Link>
            </div>

            <div className="rounded-2xl border border-[#E8D7F0] bg-white px-3.5 py-3 shadow-2xs">
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-bold text-[#301B35]">
                  Your Matching Signals
                </p>
                <Link
                  href="/profile"
                  className="rounded-full bg-[#F4DFF0] px-2.5 py-0.5 text-[10px] font-bold text-[#301B35] hover:bg-[#D978C7] hover:text-white"
                >
                  Edit
                </Link>
              </div>
              {userInterests.length > 0 ? (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {userInterests.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1 rounded-full border border-[#E8D7F0] bg-[#FBF5FA] px-2.5 py-0.5 text-[11px] font-medium text-[#301B35]"
                    >
                      <span>{item.emoji}</span>
                      <span>{item.label}</span>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-[#6D5E70]">
                  Add interests in Profile to improve matching.
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      <FilterSheet
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        mode={mode}
        filters={{ ...filters, interestedIn: activeGenderPref }}
        onApply={applyAndPersistFilters}
      />

      <LiveSelfieModal
        open={selfieModalOpen}
        onClose={() => setSelfieModalOpen(false)}
        onVerified={() => startSmartMatch(excludedIds, true)}
      />
    </div>
  );
}
