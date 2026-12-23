"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { frienlyApi } from "@/lib/api";
import { unsubscribeFromWebPush } from "@/lib/notify";
import { getChatSocket } from "@/lib/socket";
import type {
  AppMode,
  AuthUser,
  ChatConversation,
  ChatMessage,
  DiscoveryFilters,
  IncomingFriendRequest,
  MatchConnection,
  NotificationItem,
} from "@/types";

export interface MatchCelebrationData {
  name: string;
  photo: string;
  conversationId?: string;
}

export interface ActiveLiveChatInfo {
  conversationId: string;
  peerName: string;
}

interface AppStateContextValue {
  user: AuthUser | null;
  authLoading: boolean;
  refreshUser: (silent?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  filters: DiscoveryFilters;
  setFilters: (filters: DiscoveryFilters) => void;
  notifications: NotificationItem[];
  prependNotification: (item: NotificationItem) => void;
  refreshNotifications: () => Promise<NotificationItem[]>;
  markNotificationsRead: () => Promise<void>;
  connections: MatchConnection[];
  setConnections: React.Dispatch<React.SetStateAction<MatchConnection[]>>;
  incomingRequests: IncomingFriendRequest[];
  setIncomingRequests: React.Dispatch<React.SetStateAction<IncomingFriendRequest[]>>;
  matchesLoaded: boolean;
  refreshMatches: (force?: boolean) => Promise<void>;
  conversations: ChatConversation[];
  setConversations: React.Dispatch<React.SetStateAction<ChatConversation[]>>;
  chatsLoaded: boolean;
  refreshChats: (force?: boolean) => Promise<void>;
  messagesCache: Record<string, ChatMessage[]>;
  setMessagesForThread: (
    threadId: string,
    updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])
  ) => void;
  celebrationMatch: MatchCelebrationData | null;
  setCelebrationMatch: (match: MatchCelebrationData | null) => void;
  activeLiveChat: ActiveLiveChatInfo | null;
  setActiveLiveChat: (chat: ActiveLiveChatInfo | null) => void;
  pendingNavHref: string | null;
  setPendingNavHref: (href: string | null) => void;
  toast: string | null;
  showToast: (message: string, durationMs?: number) => void;
}

const AppStateContext = createContext<AppStateContextValue | null>(null);

function normalizeInterestedInLabel(raw?: string | null) {
  const token = (raw ?? "").trim().toLowerCase();
  if (token === "women" || token === "woman" || token === "female") return "Women";
  if (token === "men" || token === "man" || token === "male") return "Men";
  return "Everyone";
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [mode, setMode] = useState<AppMode>("friend");
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [connections, setConnections] = useState<MatchConnection[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<IncomingFriendRequest[]>([]);
  const [matchesLoaded, setMatchesLoaded] = useState(false);
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [chatsLoaded, setChatsLoaded] = useState(false);
  const [messagesCache, setMessagesCache] = useState<Record<string, ChatMessage[]>>({});
  const [celebrationMatch, setCelebrationMatch] =
    useState<MatchCelebrationData | null>(null);
  const [activeLiveChat, setActiveLiveChat] =
    useState<ActiveLiveChatInfo | null>(null);
  const [pendingNavHref, setPendingNavHref] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [filters, setFilters] = useState<DiscoveryFilters>({
    ageMin: 18,
    ageMax: 35,
    maxDistanceKm: 10,
    verifiedOnly: false,
  });
  const hasUserRef = useRef(false);
  const modeRef = useRef<AppMode>(mode);
  modeRef.current = mode;
  const matchesFetchedAtRef = useRef(0);
  const chatsFetchedAtRef = useRef(0);

  const showToast = useCallback((message: string, durationMs = 3800) => {
    setToast(message);
    setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, durationMs);
  }, []);

  const refreshNotifications = useCallback(async () => {
    try {
      const res = await frienlyApi.notifications.list();
      setNotifications(res.notifications);
      return res.notifications;
    } catch {
      return [];
    }
  }, []);

  const prependNotification = useCallback((item: NotificationItem) => {
    setNotifications((prev) => {
      const filtered = prev.filter((n) => n.id !== item.id);
      return [item, ...filtered].slice(0, 50);
    });
  }, []);

  const refreshMatches = useCallback(async (force = false) => {
    if (!force && matchesFetchedAtRef.current > 0 && Date.now() - matchesFetchedAtRef.current < 15_000) {
      return;
    }
    try {
      const overview = await frienlyApi.dating.overview();
      const friendItems: MatchConnection[] = overview.friends.map((f) => ({
        connectionId: f.friendshipId,
        conversationId: f.conversationId,
        mode: "friend",
        user: f.user,
        createdAt: f.createdAt,
      }));
      const datingItems: MatchConnection[] = overview.matches.map((m) => ({
        connectionId: m.matchId,
        conversationId: m.conversationId,
        mode: "dating",
        user: m.user,
        createdAt: m.createdAt,
      }));
      setConnections(
        [...datingItems, ...friendItems].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
      );
      setIncomingRequests(overview.incoming);
      setMatchesLoaded(true);
      matchesFetchedAtRef.current = Date.now();
    } catch {
    }
  }, []);

  const refreshChats = useCallback(async (force = false) => {
    if (!force && chatsFetchedAtRef.current > 0 && Date.now() - chatsFetchedAtRef.current < 15_000) {
      return;
    }
    try {
      const res = await frienlyApi.chats.list();
      setConversations(res.conversations);
      setChatsLoaded(true);
      chatsFetchedAtRef.current = Date.now();
    } catch {
    }
  }, []);

  const setMessagesForThread = useCallback(
    (
      threadId: string,
      updater: ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[])
    ) => {
      setMessagesCache((prev) => {
        const current = prev[threadId] ?? [];
        const next = typeof updater === "function" ? updater(current) : updater;
        return { ...prev, [threadId]: next };
      });
    },
    []
  );

  const refreshUser = useCallback(
    async (silent = false) => {
      if (!silent && !hasUserRef.current) {
        setAuthLoading(true);
      }
      try {
        const res = await frienlyApi.auth.me();
        hasUserRef.current = true;
        setUser(res.user);
        if (res.user.modes) {
          if (!res.user.modes.friendEnabled && res.user.modes.datingEnabled) {
            setMode("dating");
          }
        }
        if (res.user.preferences) {
          const activeMode =
            res.user.modes && !res.user.modes.friendEnabled && res.user.modes.datingEnabled
              ? "dating"
              : modeRef.current;
          const modePref =
            activeMode === "friend"
              ? res.user.preferences.friendInterestedIn?.[0]
              : res.user.preferences.datingInterestedIn?.[0];
          setFilters((prev) => ({
            ...prev,
            ageMin: res.user.preferences!.ageMin,
            ageMax: res.user.preferences!.ageMax,
            maxDistanceKm: res.user.preferences!.maxDistanceKm,
            interestedIn: normalizeInterestedInLabel(modePref),
          }));
        }
        if (res.notifications) {
          setNotifications(res.notifications);
        } else {
          void refreshNotifications();
        }
        void refreshMatches(true);
        void refreshChats(true);
      } catch {
        hasUserRef.current = false;
        matchesFetchedAtRef.current = 0;
        chatsFetchedAtRef.current = 0;
        setUser(null);
        setNotifications([]);
        setConnections([]);
        setIncomingRequests([]);
        setConversations([]);
        setMessagesCache({});
        setActiveLiveChat(null);
        setPendingNavHref(null);
        setMatchesLoaded(false);
        setChatsLoaded(false);
      } finally {
        setAuthLoading(false);
      }
    },
    [refreshNotifications, refreshMatches, refreshChats]
  );

  useEffect(() => {
    if (!user?.preferences) return;
    const raw =
      mode === "friend"
        ? user.preferences.friendInterestedIn?.[0]
        : user.preferences.datingInterestedIn?.[0];
    const normalized = normalizeInterestedInLabel(raw);
    setFilters((prev) =>
      prev.interestedIn === normalized
        ? prev
        : { ...prev, interestedIn: normalized }
    );
  }, [user, mode]);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const socket = getChatSocket();
    if (user) {
      if (!socket.connected) socket.connect();
    } else if (socket.connected) {
      socket.disconnect();
    }
  }, [user]);

  async function logout() {
    try {
      await unsubscribeFromWebPush();
      await frienlyApi.auth.logout();
    } finally {
      hasUserRef.current = false;
      matchesFetchedAtRef.current = 0;
      chatsFetchedAtRef.current = 0;
      setUser(null);
      setNotifications([]);
      setConnections([]);
      setIncomingRequests([]);
      setConversations([]);
      setMessagesCache({});
      setActiveLiveChat(null);
      setPendingNavHref(null);
      setMatchesLoaded(false);
      setChatsLoaded(false);
      getChatSocket().disconnect();
      showToast("Signed out");
    }
  }

  async function markNotificationsRead() {
    try {
      await frienlyApi.notifications.readAll();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, readAt: n.readAt ?? new Date().toISOString() }))
      );
    } catch {
    }
  }

  return (
    <AppStateContext.Provider
      value={{
        user,
        authLoading,
        refreshUser,
        logout,
        mode,
        setMode,
        filters,
        setFilters,
        notifications,
        prependNotification,
        refreshNotifications,
        markNotificationsRead,
        connections,
        setConnections,
        incomingRequests,
        setIncomingRequests,
        matchesLoaded,
        refreshMatches,
        conversations,
        setConversations,
        chatsLoaded,
        refreshChats,
        messagesCache,
        setMessagesForThread,
        celebrationMatch,
        setCelebrationMatch,
        activeLiveChat,
        setActiveLiveChat,
        pendingNavHref,
        setPendingNavHref,
        toast,
        showToast,
      }}
    >
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used inside AppStateProvider");
  return ctx;
}
