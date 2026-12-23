"use client";

import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bell,
  Heart,
  Home,
  MessageCircle,
  ShieldCheck,
  User,
  Users,
  X,
} from "lucide-react";
import { frienlyApi } from "@/lib/api";
import { useAppState } from "@/lib/app-state";
import { resolveAvatarUrl } from "@/lib/avatars";
import { DEFAULT_AVATAR } from "@/lib/constants";
import { FrienlyLogo, VerifiedBadge } from "@/components/ui-primitives";
import { InstallAppButton } from "@/components/install-app-prompt";
import {
  flashTabNotice,
  getNotificationPermission,
  playMatchChime,
  requestNotificationPermission,
  showBrowserNotification,
  subscribeToWebPush,
} from "@/lib/notify";
import { getChatSocket } from "@/lib/socket";
import type { DiscoveryCandidate, NotificationItem } from "@/types";

function notificationRoute(type: string, url?: string) {
  if (url && url.startsWith("/")) return url;
  if (type === "FRIEND_REQUEST" || type === "LIKE_RECEIVED") return "/matches";
  if (type === "FRIEND_ACCEPTED" || type === "NEW_MATCH" || type === "NEW_MESSAGE") {
    return "/chats";
  }
  return "/";
}

const NAV_ITEMS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/matches", label: "Matches", icon: Users },
  { href: "/chats", label: "Chats", icon: MessageCircle },
  { href: "/profile", label: "Profile", icon: User },
];

export function TopHeader({
  title,
  showBrand = true,
  rightSlot,
}: {
  title?: string;
  showBrand?: boolean;
  rightSlot?: ReactNode;
}) {
  const router = useRouter();
  const {
    user,
    mode,
    notifications,
    markNotificationsRead,
    activeLiveChat,
    setPendingNavHref,
    showToast,
  } = useAppState();
  const isDating = mode === "dating";
  const [notifOpen, setNotifOpen] = useState(false);
  const [permState, setPermState] = useState<NotificationPermission | "unsupported">("granted");
  const unreadCount = notifications.filter((n) => !n.readAt).length;
  const avatarUrl =
    resolveAvatarUrl(user?.avatarId) || user?.photos?.[0]?.url || DEFAULT_AVATAR;

  useEffect(() => {
    setPermState(getNotificationPermission());
  }, [notifOpen]);

  async function enableAlerts() {
    const result = await requestNotificationPermission();
    setPermState(result);
    if (result === "granted") {
      void subscribeToWebPush();
      showToast("Notifications enabled! You won't miss any activity.");
    } else if (result === "denied") {
      showToast("Enable notifications in your browser site settings.");
    }
  }

  function guardLink(e: MouseEvent<HTMLAnchorElement>, href: string) {
    if (activeLiveChat) {
      e.preventDefault();
      setPendingNavHref(href);
    }
  }

  return (
    <header className="relative z-20 flex items-center justify-between px-3.5 pt-2.5 pb-1 sm:px-4 md:px-6 md:pt-4 md:pb-2">
      <div>
        {showBrand ? (
          <Link
            href="/"
            onClick={(e) => guardLink(e, "/")}
            aria-label="Frienly home"
            className="inline-flex items-center"
          >
            <FrienlyLogo />
          </Link>
        ) : (
          <h1 className="text-xl font-bold text-[#301B35] md:text-2xl">{title}</h1>
        )}
      </div>

      <div className="flex items-center gap-2">
        {rightSlot}
        <InstallAppButton variant="compact" className="md:hidden inline-flex items-center gap-1 rounded-full border border-[#D978C7]/40 bg-[#F4DFF0]/60 px-2.5 py-1.5 text-[11px] font-semibold text-[#301B35] transition hover:border-[#D978C7]" />
        {user ? (
          <>
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => {
                setNotifOpen((o) => !o);
                void markNotificationsRead();
              }}
              className={`relative flex h-9 w-9 items-center justify-center rounded-full border bg-white text-[#301B35] shadow-xs transition ${
                isDating
                  ? "border-[#FECDD3] hover:border-[#E11D48]"
                  : "border-[#E8D7F0] hover:border-[#D978C7]"
              }`}
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span
                  className={`absolute top-1.5 right-1.5 h-2 w-2 rounded-full ${
                    isDating ? "bg-[#E11D48]" : "bg-[#D978C7]"
                  }`}
                />
              )}
            </button>
            <Link
              href="/profile"
              onClick={(e) => guardLink(e, "/profile")}
              aria-label="My profile"
              className={`h-9 w-9 overflow-hidden rounded-full border-2 ${
                isDating
                  ? "border-[#E11D48] bg-[#FFE4E6]"
                  : "border-[#D978C7] bg-[#F4DFF0]"
              }`}
            >
              <img
                src={avatarUrl}
                alt={user.profile?.displayName ?? "Profile"}
                className="h-full w-full object-cover"
              />
            </Link>
          </>
        ) : (
          <Link
            href="/auth"
            className="rounded-full bg-[#D978C7] px-4 py-2 text-xs font-semibold text-white shadow-xs"
          >
            Sign In
          </Link>
        )}
      </div>

      {notifOpen && (
        <div className="absolute top-16 right-4 z-40 w-80 rounded-2xl border border-[#E8D7F0] bg-white p-3 shadow-lg">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-xs font-bold text-[#301B35]">Notifications</span>
            <button
              type="button"
              onClick={() => setNotifOpen(false)}
              className="text-[#8A7C8D]"
              aria-label="Close notifications"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {permState === "default" && (
            <button
              type="button"
              onClick={() => void enableAlerts()}
              className="mb-2 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#D978C7] px-3 py-2 text-[11px] font-semibold text-white transition hover:bg-[#C85FB5]"
            >
              <Bell className="h-3.5 w-3.5" />
              Allow Browser Notifications
            </button>
          )}
          {permState === "denied" && (
            <p className="mb-2 rounded-xl bg-amber-50 px-2.5 py-1.5 text-[10px] text-amber-800">
              Browser alerts are blocked. Allow them in your browser site settings to get instant alerts.
            </p>
          )}
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#8A7C8D]">
                No notifications yet.
              </p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    setNotifOpen(false);
                    const href = notificationRoute(n.type, n.url);
                    if (activeLiveChat) setPendingNavHref(href);
                    else router.push(href);
                  }}
                  className="w-full rounded-xl bg-[#FBF5FA] p-2.5 text-left transition hover:bg-[#F4DFF0]/60"
                >
                  <p className="text-xs font-semibold text-[#301B35]">{n.title}</p>
                  <p className="text-[11px] text-[#8A7C8D]">{n.body}</p>
                  <p className="mt-1 text-[10px] text-[#D978C7]">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function BottomNavigation() {
  const pathname = usePathname();
  const {
    mode,
    activeLiveChat,
    setPendingNavHref,
    conversations,
    incomingRequests,
  } = useAppState();
  const isDating = mode === "dating";
  const unreadChats = conversations.reduce(
    (sum, c) => sum + (c.unreadCount || 0),
    0
  );
  const pendingReqCount = incomingRequests.length;

  return (
    <nav
      aria-label="Primary mobile navigation"
      className="fixed inset-x-0 bottom-2 z-30 mx-auto w-[calc(100%-1.5rem)] max-w-[400px] pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <div
        className={`grid grid-cols-4 items-center gap-1 rounded-[28px] border bg-white/95 px-2 py-1.5 shadow-[0_8px_30px_rgba(48,27,53,0.12)] backdrop-blur-md transition-colors ${
          isDating ? "border-[#FECDD3]" : "border-[#E8D7F0]"
        }`}
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
          const badge =
            href === "/chats"
              ? unreadChats
              : href === "/matches"
                ? pendingReqCount
                : 0;
          return (
            <Link
              key={href}
              href={href}
              onClick={(e) => {
                if (activeLiveChat) {
                  e.preventDefault();
                  setPendingNavHref(href);
                }
              }}
              aria-label={label}
              aria-current={active ? "page" : undefined}
              className={`relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 py-1 transition-all ${
                active
                  ? isDating
                    ? "bg-gradient-to-r from-[#FB7185] to-[#E11D48] text-white shadow-[0_6px_16px_-4px_rgba(225,29,72,0.55)]"
                    : "bg-gradient-to-r from-[#DF7FCA] to-[#C85FB5] text-white shadow-[0_6px_16px_-4px_rgba(217,120,199,0.75)]"
                  : "text-[#6D5E70] hover:text-[#301B35]"
              }`}
            >
              <Icon
                className={`h-4.5 w-4.5 ${active ? "text-white" : ""}`}
              />
              <span
                className={`text-[10px] leading-none font-semibold ${
                  active ? "text-white" : "text-[#6D5E70]"
                }`}
              >
                {label}
              </span>
              {badge > 0 && (
                <span
                  className={`absolute top-1 right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[9px] font-bold ${
                    active
                      ? isDating
                        ? "bg-white text-[#E11D48]"
                        : "bg-white text-[#C85FB5]"
                      : isDating
                        ? "bg-[#E11D48] text-white"
                        : "bg-[#D978C7] text-white"
                  }`}
                >
                  {badge > 9 ? "9+" : badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function MatchCelebrationModal() {
  const router = useRouter();
  const { celebrationMatch, setCelebrationMatch, user } = useAppState();

  if (!celebrationMatch) return null;
  const myPhoto =
    resolveAvatarUrl(user?.avatarId) || user?.photos?.[0]?.url || DEFAULT_AVATAR;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#301B35]/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-sm rounded-[32px] bg-white p-6 text-center shadow-2xl">
        <div className="relative mx-auto mt-2 mb-6 flex h-52 w-60 items-center justify-center">
          <div className="absolute top-0 left-2 h-40 w-32 -rotate-6 overflow-hidden rounded-3xl border-4 border-white shadow-md">
            <img src={myPhoto} alt="You" className="h-full w-full object-cover" />
          </div>
          <div className="absolute right-2 bottom-0 h-40 w-32 rotate-6 overflow-hidden rounded-3xl border-4 border-white shadow-md">
            <img
              src={celebrationMatch.photo}
              alt={celebrationMatch.name}
              className="h-full w-full object-cover"
            />
          </div>
          <span className="relative z-10 inline-flex items-center gap-1.5 rounded-full bg-[#D978C7] px-4 py-1.5 text-sm font-bold text-white shadow-md">
            <Heart className="h-4 w-4 fill-white" />
            It&apos;s a Match
          </span>
        </div>

        <h2 className="text-xl font-bold text-[#301B35]">
          You and <span className="text-[#D978C7]">{celebrationMatch.name}</span> matched!
        </h2>
        <p className="mt-1.5 text-xs text-[#8A7C8D]">
          Start a genuine conversation with zero paywalls.
        </p>

        <button
          type="button"
          onClick={() => {
            const target = celebrationMatch.conversationId
              ? `/chats?thread=${celebrationMatch.conversationId}`
              : "/chats";
            setCelebrationMatch(null);
            router.push(target);
          }}
          className="mt-5 w-full rounded-full bg-[#D978C7] py-3 text-sm font-semibold text-white shadow-xs"
        >
          Say Hello 👋
        </button>
        <button
          type="button"
          onClick={() => setCelebrationMatch(null)}
          className="mt-2.5 w-full py-2 text-xs font-semibold text-[#8A7C8D]"
        >
          Not Now, I&apos;ll Talk Later
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    toast,
    user,
    mode,
    authLoading,
    activeLiveChat,
    setActiveLiveChat,
    pendingNavHref,
    setPendingNavHref,
    refreshChats,
    refreshMatches,
    notifications,
    refreshNotifications,
    prependNotification,
    showToast,
    conversations,
    incomingRequests,
  } = useAppState();
  const isDating = mode === "dating";
  const unreadChats = conversations.reduce(
    (sum, c) => sum + (c.unreadCount || 0),
    0
  );
  const pendingReqCount = incomingRequests.length;
  const [leavingChat, setLeavingChat] = useState(false);
  const [showPermPrompt, setShowPermPrompt] = useState(false);
  const [requestingPerm, setRequestingPerm] = useState(false);
  const [liveNotice, setLiveNotice] = useState<NotificationItem | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const seededNotifsRef = useRef(false);
  const [liveInvite, setLiveInvite] = useState<{
    seekerId: string;
    mode: "friend" | "dating";
    pick: DiscoveryCandidate;
    expiresAt: number;
  } | null>(null);
  const [acceptingInvite, setAcceptingInvite] = useState(false);
  const isAuthRoute = pathname.startsWith("/auth");
  const isPublicGuestRoute =
    pathname === "/" ||
    isAuthRoute ||
    pathname.startsWith("/privacy") ||
    pathname.startsWith("/safety") ||
    pathname.startsWith("/admin");

  useEffect(() => {
    if (!authLoading && !user && !isPublicGuestRoute) {
      router.replace("/");
    }
  }, [authLoading, user, isPublicGuestRoute, router]);

  useEffect(() => {
    if (!liveInvite) return;
    const ms = Math.max(0, liveInvite.expiresAt - Date.now());
    const t = setTimeout(() => setLiveInvite(null), ms);
    return () => clearTimeout(t);
  }, [liveInvite]);

  useEffect(() => {
    if (!user || isAuthRoute || typeof window === "undefined") {
      setShowPermPrompt(false);
      return;
    }
    const perm = getNotificationPermission();
    if (perm === "granted") {
      void subscribeToWebPush();
    }
    let timer: ReturnType<typeof setTimeout> | null = null;
    const schedulePrompt = (delayMs: number) => {
      if (timer) clearTimeout(timer);
      if (getNotificationPermission() === "default") {
        timer = setTimeout(() => {
          if (getNotificationPermission() === "default") {
            setShowPermPrompt(true);
          }
        }, delayMs);
      } else {
        setShowPermPrompt(false);
      }
    };
    schedulePrompt(900);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        schedulePrompt(700);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [user, isAuthRoute]);

  useEffect(() => {
    if (!liveNotice) return;
    const t = setTimeout(() => setLiveNotice(null), 5500);
    return () => clearTimeout(t);
  }, [liveNotice]);

  async function handleAllowNotifications() {
    if (requestingPerm) return;
    setRequestingPerm(true);
    try {
      const result = await requestNotificationPermission();
      setShowPermPrompt(false);
      if (result === "granted") {
        void subscribeToWebPush();
        showToast("Notifications enabled! You'll get instant alerts.", 4000);
        showBrowserNotification({
          title: "Frienly alerts are ON",
          body: "We'll notify you for friend requests, likes, matches, and messages.",
          tag: "frienly-welcome",
          url: "/",
        });
      } else if (result === "denied") {
        showToast("Blocked in browser. Enable it anytime in site settings.", 4500);
      }
    } finally {
      setRequestingPerm(false);
    }
  }

  function dismissPermPrompt() {
    setShowPermPrompt(false);
  }

  useEffect(() => {
    if (!user || isAuthRoute) return;
    router.prefetch("/");
    router.prefetch("/matches");
    router.prefetch("/chats");
    router.prefetch("/profile");
  }, [user, isAuthRoute, router]);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const nav = navigator as Navigator & {
      setAppBadge?: (count?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    const total = unreadChats + pendingReqCount;
    if (total > 0) {
      void nav.setAppBadge?.(total).catch(() => {});
    } else {
      void nav.clearAppBadge?.().catch(() => {});
    }
  }, [unreadChats, pendingReqCount]);

  useEffect(() => {
    if (!user) {
      seenNotifIdsRef.current.clear();
      seededNotifsRef.current = false;
      return;
    }
    if (!seededNotifsRef.current && notifications.length > 0) {
      for (const n of notifications) seenNotifIdsRef.current.add(n.id);
      seededNotifsRef.current = true;
    }
  }, [user, notifications]);

  useEffect(() => {
    if (!user || isAuthRoute) return;
    const socket = getChatSocket();
    const triggerNotificationAlert = (
      payload: NotificationItem,
      fromSocket: boolean
    ) => {
      if (!payload?.id || !payload?.title) return;
      if (!fromSocket && seenNotifIdsRef.current.has(payload.id)) return;
      seenNotifIdsRef.current.add(payload.id);
      seededNotifsRef.current = true;
      prependNotification(payload);
      if (
        payload.type === "FRIEND_REQUEST" ||
        payload.type === "FRIEND_ACCEPTED" ||
        payload.type === "LIKE_RECEIVED" ||
        payload.type === "NEW_MATCH"
      ) {
        void refreshMatches(true);
      }
      if (
        payload.type === "NEW_MESSAGE" ||
        payload.type === "FRIEND_ACCEPTED" ||
        payload.type === "NEW_MATCH"
      ) {
        void refreshChats(true);
      }
      if (payload.type === "LIVE_INVITE") return;
      const inActiveThread =
        typeof window !== "undefined" &&
        pathname.startsWith("/chats") &&
        window.location.search.includes("thread=") &&
        !document.hidden;
      if (payload.type === "NEW_MESSAGE" && inActiveThread) return;
      playMatchChime();
      flashTabNotice(`${payload.title} — ${payload.body}`);
      const target = notificationRoute(payload.type, payload.url);
      showBrowserNotification({
        title: payload.title,
        body: payload.body,
        tag: `notice-${payload.type}-${payload.id}`,
        url: target,
        onClick: () => router.push(target),
      });
      setLiveNotice(payload);
    };

    const syncMissedNotifications = async () => {
      const latest = await refreshNotifications();
      if (!seededNotifsRef.current) {
        for (const n of latest) seenNotifIdsRef.current.add(n.id);
        seededNotifsRef.current = true;
        return;
      }
      const unseenUnread = latest
        .filter((n) => !n.readAt && !seenNotifIdsRef.current.has(n.id))
        .reverse();
      for (const n of unseenUnread.slice(-2)) {
        triggerNotificationAlert(n, false);
      }
      for (const n of latest) seenNotifIdsRef.current.add(n.id);
    };

    const onDirectOpen = (payload: {
      conversationId?: string;
      mode?: "friend" | "dating";
    }) => {
      if (!payload?.conversationId) return;
      void refreshChats(true);
      void refreshMatches(true);
      setLiveInvite(null);
      if (activeLiveChat || pathname.startsWith("/chats")) return;
      playMatchChime();
      flashTabNotice("New live match! Opening chat...");
      showBrowserNotification({
        title: payload.mode === "dating" ? "It's a Match!" : "Friend match found!",
        body: "Opening your chat now.",
        tag: `match-${payload.conversationId}`,
        url: `/chats?thread=${payload.conversationId}`,
        onClick: () => router.push(`/chats?thread=${payload.conversationId}`),
      });
      showToast(
        payload.mode === "dating"
          ? "It's a match! Opening chat..."
          : "You matched! Opening chat..."
      );
      router.push(`/chats?thread=${payload.conversationId}`);
    };
    const onLiveInvite = (payload: {
      seekerId: string;
      mode: "friend" | "dating";
      pick: DiscoveryCandidate;
      expiresAt: number;
    }) => {
      if (!payload?.seekerId || !payload?.pick) return;
      if (activeLiveChat || pathname.startsWith("/chats")) return;
      setLiveInvite(payload);
      playMatchChime();
      flashTabNotice(`${payload.pick.displayName} wants to match right now!`);
      showBrowserNotification({
        title: `${payload.pick.displayName} wants to chat live!`,
        body:
          payload.mode === "dating"
            ? "Find a Date live invite • Tap to open Frienly"
            : "Make Friends live invite • Tap to open Frienly",
        tag: `invite-${payload.seekerId}`,
        url: "/",
        onClick: () => router.push("/"),
      });
    };
    const onNewNotification = (payload: NotificationItem) => {
      triggerNotificationAlert(payload, true);
    };
    const onSocketConnect = () => {
      void syncMissedNotifications();
    };
    const onFocusOrVisible = () => {
      if (document.visibilityState !== "visible") return;
      if (!socket.connected) socket.connect();
      void syncMissedNotifications();
    };

    const pollTimer = setInterval(() => {
      if (document.visibilityState === "visible" && !socket.connected) {
        socket.connect();
        void syncMissedNotifications();
      }
    }, 15_000);

    if (!socket.connected) socket.connect();
    socket.on("connect", onSocketConnect);
    socket.on("match:direct_open", onDirectOpen);
    socket.on("smartmatch:invite", onLiveInvite);
    socket.on("notification:new", onNewNotification);
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    return () => {
      clearInterval(pollTimer);
      socket.off("connect", onSocketConnect);
      socket.off("match:direct_open", onDirectOpen);
      socket.off("smartmatch:invite", onLiveInvite);
      socket.off("notification:new", onNewNotification);
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
    };
  }, [
    user,
    isAuthRoute,
    activeLiveChat,
    pathname,
    refreshChats,
    refreshMatches,
    refreshNotifications,
    prependNotification,
    showToast,
    router,
  ]);

  function acceptLiveInvite() {
    if (!liveInvite || acceptingInvite) return;
    setAcceptingInvite(true);
    const socket = getChatSocket();
    socket.emit(
      "smartmatch:accept_invite",
      { seekerId: liveInvite.seekerId, mode: liveInvite.mode },
      (ack?: {
        paired?: boolean;
        conversationId?: string;
        error?: string;
        message?: string;
      }) => {
        setAcceptingInvite(false);
        setLiveInvite(null);
        if (ack?.paired && ack.conversationId) {
          void refreshChats();
          showToast(`Connected with ${liveInvite.pick.displayName}! Opening chat...`);
          router.push(`/chats?thread=${ack.conversationId}`);
        } else {
          showToast(ack?.message ?? "Live invite expired.");
        }
      }
    );
  }

  function handleNavClick(e: MouseEvent<HTMLAnchorElement>, href: string) {
    if (activeLiveChat) {
      e.preventDefault();
      setPendingNavHref(href);
    }
  }

  async function confirmLeaveLiveChat() {
    if (!pendingNavHref || leavingChat) return;
    const target = pendingNavHref;
    setLeavingChat(true);
    try {
      if (activeLiveChat) {
        await frienlyApi.chats
          .endLiveChat(activeLiveChat.conversationId)
          .catch(() => {});
      }
      setActiveLiveChat(null);
      setPendingNavHref(null);
      void refreshChats();
      router.push(target);
    } finally {
      setLeavingChat(false);
    }
  }

  if (isAuthRoute || !user) {
    return (
      <div className="min-h-[100dvh] bg-[#FBF5FA]">
        {!authLoading && !user && !isPublicGuestRoute ? (
          <div className="flex min-h-[100dvh] items-center justify-center p-6">
            <div className="h-8 w-8 animate-spin rounded-full border-3 border-[#F4DFF0] border-t-[#D978C7]" />
          </div>
        ) : (
          children
        )}
        {toast && (
          <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#301B35] px-4 py-2 text-xs font-medium text-white shadow-lg">
            {toast}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`min-h-[100dvh] transition-colors md:flex ${
        isDating ? "bg-[#FFF5F7]" : "bg-[#FBF5FA]"
      }`}
    >
      <aside
        className={`hidden w-60 shrink-0 flex-col justify-between border-r bg-white p-5 transition-colors md:sticky md:top-0 md:flex md:h-screen ${
          isDating ? "border-[#FECDD3]" : "border-[#E8D7F0]"
        }`}
      >
        <div>
          <Link
            href="/"
            onClick={(e) => handleNavClick(e, "/")}
            aria-label="Frienly home"
            className="inline-flex items-center"
          >
            <FrienlyLogo size="md" />
          </Link>
          <p className="mt-0.5 text-[11px] text-[#8A7C8D]">
            {isDating ? "Dating Mode Active" : "Make Friends & Find Dates Online"}
          </p>

          <nav className="mt-7 space-y-1.5" aria-label="Desktop navigation">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              const badge =
                href === "/chats"
                  ? unreadChats
                  : href === "/matches"
                    ? pendingReqCount
                    : 0;
              return (
                <Link
                  key={href}
                  href={href}
                  onClick={(e) => handleNavClick(e, href)}
                  className={`flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition ${
                    active
                      ? isDating
                        ? "bg-[#FFE4E6] text-[#301B35]"
                        : "bg-[#F4DFF0] text-[#301B35]"
                      : isDating
                        ? "text-[#8A7C8D] hover:bg-[#FFF5F7] hover:text-[#301B35]"
                        : "text-[#8A7C8D] hover:bg-[#FBF5FA] hover:text-[#301B35]"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-4.5 w-4.5 ${
                        active
                          ? isDating
                            ? "text-[#E11D48]"
                            : "text-[#D978C7]"
                          : ""
                      }`}
                    />
                    {label}
                  </span>
                  {badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold text-white ${
                        isDating ? "bg-[#E11D48]" : "bg-[#D978C7]"
                      }`}
                    >
                      {badge > 99 ? "99+" : badge}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2">
          <InstallAppButton />
          <Link
            href={user ? "/safety" : "/auth"}
            onClick={(e) => handleNavClick(e, user ? "/safety" : "/auth")}
            className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold text-[#301B35] ${
              isDating
                ? "border-[#FECDD3] bg-[#FFF5F7]"
                : "border-[#E8D7F0] bg-[#FBF5FA]"
            }`}
          >
            <ShieldCheck className="h-4 w-4 text-[#36B982]" />
            {user ? "Safety & Privacy" : "Sign In / Join"}
          </Link>
          <Link
            href="/privacy"
            onClick={(e) => handleNavClick(e, "/privacy")}
            className="block px-3.5 text-[11px] font-medium text-[#8A7C8D] hover:text-[#301B35]"
          >
            Privacy Policy
          </Link>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-4xl flex-1 pb-20 md:pb-8">
        {children}
      </main>

      <BottomNavigation />
      <MatchCelebrationModal />

      {pendingNavHref && activeLiveChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#301B35]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center gap-2.5 text-amber-600">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold text-[#301B35]">
                Leave live chat?
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#8A7C8D]">
              You haven&apos;t connected with{" "}
              <span className="font-semibold text-[#301B35]">
                {activeLiveChat.peerName}
              </span>{" "}
              yet. If you switch tabs now, you can lose this like/match and the
              live chat will end.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={leavingChat}
                onClick={() => setPendingNavHref(null)}
                className="flex-1 rounded-full bg-[#D978C7] py-2.5 text-xs font-semibold text-white"
              >
                Stay in Chat
              </button>
              <button
                type="button"
                disabled={leavingChat}
                onClick={() => void confirmLeaveLiveChat()}
                className="flex-1 rounded-full border border-rose-200 bg-rose-50 py-2.5 text-xs font-semibold text-rose-600"
              >
                {leavingChat ? "Ending..." : "Leave & End Chat"}
              </button>
            </div>
          </div>
        </div>
      )}

      {liveInvite && (
        <div
          role="dialog"
          aria-label="Live match invite"
          className="fixed right-3 bottom-20 left-3 z-40 mx-auto max-w-md rounded-3xl border-2 border-[#D978C7] bg-white p-3.5 shadow-[0_14px_34px_-10px_rgba(217,120,199,0.55)] md:bottom-6"
        >
          <div className="flex items-center gap-3">
            <img
              src={
                resolveAvatarUrl(liveInvite.pick.avatarId) ||
                liveInvite.pick.photos?.[0] ||
                DEFAULT_AVATAR
              }
              alt={liveInvite.pick.displayName}
              className="h-12 w-12 shrink-0 rounded-full border-2 border-[#D978C7] object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-bold text-[#301B35]">
                  {liveInvite.pick.displayName}, {liveInvite.pick.age}
                </span>
                {liveInvite.pick.verified && <VerifiedBadge />}
                <span className="rounded-full bg-[#36B982]/15 px-2 py-0.5 text-[10px] font-bold text-[#1D7A54]">
                  Live now
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-[#6D5E70]">
                {liveInvite.mode === "dating" ? "Find a Date" : "Make Friends"} • Looking to chat right now
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss live invite"
              onClick={() => setLiveInvite(null)}
              className="rounded-full p-1 text-[#8A7C8D] hover:bg-[#FBF5FA]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 flex gap-2">
            <button
              type="button"
              onClick={() => setLiveInvite(null)}
              className="flex-1 rounded-full border border-[#E8D7F0] py-2 text-xs font-semibold text-[#301B35]"
            >
              Not Now
            </button>
            <button
              type="button"
              disabled={acceptingInvite}
              onClick={acceptLiveInvite}
              className="flex-1 rounded-full bg-[#D978C7] py-2 text-xs font-semibold text-white shadow-xs disabled:opacity-60"
            >
              {acceptingInvite ? "Opening..." : "Chat Now"}
            </button>
          </div>
        </div>
      )}

      {showPermPrompt && !activeLiveChat && !liveInvite && (
        <div
          role="dialog"
          aria-label="Enable notifications"
          className="fixed right-3 bottom-20 left-3 z-40 mx-auto max-w-md rounded-3xl border-2 border-[#D978C7] bg-white p-4 shadow-[0_14px_34px_-10px_rgba(217,120,199,0.55)] md:right-6 md:bottom-6 md:left-auto"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F4DFF0] text-[#D978C7]">
              <Bell className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-bold text-[#301B35]">
                Turn on instant notifications
              </h3>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#6D5E70]">
                Get notified immediately when someone sends a friend request, likes you, matches, or messages you.
              </p>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification prompt"
              onClick={dismissPermPrompt}
              className="rounded-full p-1 text-[#8A7C8D] hover:bg-[#FBF5FA]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={dismissPermPrompt}
              className="flex-1 rounded-full border border-[#E8D7F0] py-2 text-xs font-semibold text-[#6D5E70]"
            >
              Later
            </button>
            <button
              type="button"
              disabled={requestingPerm}
              onClick={() => void handleAllowNotifications()}
              className="flex-1 rounded-full bg-[#D978C7] py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#C85FB5] disabled:opacity-60"
            >
              {requestingPerm ? "Requesting..." : "Allow Notifications"}
            </button>
          </div>
        </div>
      )}

      {liveNotice && !activeLiveChat && (
        <div
          role="alert"
          className="fixed top-3 right-3 left-3 z-50 mx-auto max-w-md rounded-2xl border border-[#E8D7F0] bg-white p-3.5 shadow-[0_14px_34px_-10px_rgba(48,27,53,0.3)] md:left-auto md:w-96"
        >
          <div className="flex items-start gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F4DFF0] text-[#D978C7]">
              <Bell className="h-4 w-4" />
            </div>
            <button
              type="button"
              onClick={() => {
                const target = notificationRoute(liveNotice.type, liveNotice.url);
                setLiveNotice(null);
                router.push(target);
              }}
              className="min-w-0 flex-1 text-left"
            >
              <p className="text-xs font-bold text-[#301B35]">
                {liveNotice.title}
              </p>
              <p className="mt-0.5 text-[11px] leading-snug text-[#6D5E70]">
                {liveNotice.body}
              </p>
              <p className="mt-1 text-[10px] font-semibold text-[#D978C7]">
                Tap to open
              </p>
            </button>
            <button
              type="button"
              aria-label="Dismiss alert"
              onClick={() => setLiveNotice(null)}
              className="rounded-full p-1 text-[#8A7C8D] hover:bg-[#FBF5FA]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-20 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl bg-[#301B35] px-4 py-2 text-center text-xs font-medium text-white shadow-lg md:bottom-6"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
