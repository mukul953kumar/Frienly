"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCheck,
  Flag,
  Lock,
  PhoneOff,
  Send,
  ShieldBan,
  SkipForward,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { TopHeader } from "@/components/navigation";
import {
  EmptyState,
  LoadingSkeleton,
  VerifiedBadge,
} from "@/components/ui-primitives";
import { frienlyApi } from "@/lib/api";
import { useAppState } from "@/lib/app-state";
import { resolveAvatarUrl } from "@/lib/avatars";
import { DEFAULT_AVATAR } from "@/lib/constants";
import { flashTabNotice, playMatchChime } from "@/lib/notify";
import { getChatSocket } from "@/lib/socket";
import type {
  ChatConnectionState,
  ChatConversation,
  ChatMessage,
} from "@/types";

const QUICK_ICEBREAKERS = [
  "👋 Hey! How is your day going?",
  "☕ Coffee or chai person?",
  "🎵 What song is on repeat right now?",
  "✨ Nice vibe! Tell me one fun thing about you.",
];

const QUICK_REACTIONS = ["👋 Hey!", "😄 Haha", "✨ Nice!", "☕ Same!"];

function mergeMessage(
  list: ChatMessage[],
  incoming: ChatMessage,
  replaceTempId?: string
): ChatMessage[] {
  const withoutIncomingDupes = list.filter((m) => m.id !== incoming.id);
  if (replaceTempId && withoutIncomingDupes.some((m) => m.id === replaceTempId)) {
    return withoutIncomingDupes.map((m) =>
      m.id === replaceTempId ? incoming : m
    );
  }
  if (!replaceTempId) {
    const matchingTempIdx = withoutIncomingDupes.findIndex(
      (m) =>
        m.id.startsWith("temp-") &&
        m.senderId === incoming.senderId &&
        m.body === incoming.body
    );
    if (matchingTempIdx !== -1) {
      return withoutIncomingDupes.map((m, idx) =>
        idx === matchingTempIdx ? incoming : m
      );
    }
  }
  if (list.some((m) => m.id === incoming.id)) {
    return withoutIncomingDupes.length < list.length
      ? [...withoutIncomingDupes, incoming]
      : list;
  }
  return [...withoutIncomingDupes, incoming];
}

function ChatsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialThreadId = searchParams.get("thread");
  const {
    user,
    authLoading,
    conversations,
    setConversations,
    chatsLoaded,
    refreshChats,
    refreshMatches,
    messagesCache,
    setMessagesForThread,
    setActiveLiveChat,
    showToast,
  } = useAppState();
  const [activeId, setActiveId] = useState<string | null>(initialThreadId);
  const [liveThread, setLiveThread] = useState<ChatConversation | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [nextCursorByThread, setNextCursorByThread] = useState<
    Record<string, string | null>
  >({});
  const [connectionState, setConnectionState] = useState<ChatConnectionState>({
    status: "NONE",
  });
  const [endedByPeer, setEndedByPeer] = useState(false);
  const [endConfirmTarget, setEndConfirmTarget] = useState<{
    nextId?: string | null;
    redirectHome?: boolean;
    nextMatchMode?: "friend" | "dating";
    skipPeerId?: string;
  } | null>(null);
  const [endingChat, setEndingChat] = useState(false);
  const [reqBusy, setReqBusy] = useState(false);
  const [typingUserId, setTypingUserId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");

  const messagesCacheRef = useRef(messagesCache);
  messagesCacheRef.current = messagesCache;
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const prevMsgCountRef = useRef(0);
  const skipAutoScrollRef = useRef(false);
  const typingStopTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastTypingEmitRef = useRef(0);

  useEffect(() => {
    if (user) {
      void refreshChats();
    }
  }, [user, refreshChats]);

  useEffect(() => {
    setActiveId(initialThreadId);
    setEndedByPeer(false);
    if (!initialThreadId) {
      setLiveThread(null);
    }
  }, [initialThreadId]);

  const loadThreadMessages = useCallback(
    async (threadId: string) => {
      const hasCached = Boolean(messagesCacheRef.current[threadId]);
      if (!hasCached) setLoadingMessages(true);
      try {
        const res = await frienlyApi.chats.messages(threadId);
        if (res.conversation) {
          setLiveThread(res.conversation);
        }
        setMessagesForThread(threadId, res.messages);
        setNextCursorByThread((prev) => ({
          ...prev,
          [threadId]: res.nextCursor ?? null,
        }));
        setConnectionState(res.connection);
        void frienlyApi.chats.markRead(threadId);
      } catch {
        setLiveThread(null);
        setActiveId(null);
        setActiveLiveChat(null);
        router.replace("/chats");
        showToast("Live chat is no longer active");
      } finally {
        setLoadingMessages(false);
      }
    },
    [router, setActiveLiveChat, setMessagesForThread, showToast]
  );

  useEffect(() => {
    if (!user || !activeId) return;

    prevMsgCountRef.current = 0;
    void loadThreadMessages(activeId);

    const socket = getChatSocket();
    socket.emit("conversation:join", { conversationId: activeId });

    const onMessageNew = (msg: ChatMessage) => {
      if (msg.conversationId === activeId) {
        setMessagesForThread(activeId, (prev) => mergeMessage(prev, msg));
        if (msg.senderId !== user.id) {
          void frienlyApi.chats.markRead(activeId);
          if (typeof document !== "undefined" && document.hidden) {
            playMatchChime();
            flashTabNotice("New message on Frienly");
          }
        }
      }
      setConversations((prev) =>
        prev.map((c) =>
          c.id === msg.conversationId ? { ...c, lastMessage: msg } : c
        )
      );
    };

    const onConnectionUpdated = (p: { conversationId: string }) => {
      if (p.conversationId === activeId) {
        void loadThreadMessages(activeId);
        void refreshMatches();
        void refreshChats();
      }
    };

    const onChatEnded = (p: { conversationId: string; endedBy: string }) => {
      if (p.conversationId === activeId && p.endedBy !== user.id) {
        setEndedByPeer(true);
        setActiveLiveChat(null);
        showToast("Live chat ended by your match");
      }
    };

    const onTypingStart = (p: { conversationId: string; userId: string }) => {
      if (p.conversationId === activeId && p.userId !== user.id) {
        setTypingUserId(p.userId);
      }
    };

    const onTypingStop = (p: { conversationId: string; userId: string }) => {
      if (p.conversationId === activeId) {
        setTypingUserId(null);
      }
    };

    socket.on("message:new", onMessageNew);
    socket.on("connection:updated", onConnectionUpdated);
    socket.on("chat:ended", onChatEnded);
    socket.on("typing:start", onTypingStart);
    socket.on("typing:stop", onTypingStop);

    return () => {
      if (typingStopTimerRef.current) {
        clearTimeout(typingStopTimerRef.current);
      }
      socket.off("message:new", onMessageNew);
      socket.off("connection:updated", onConnectionUpdated);
      socket.off("chat:ended", onChatEnded);
      socket.off("typing:start", onTypingStart);
      socket.off("typing:stop", onTypingStop);
    };
  }, [
    user,
    activeId,
    loadThreadMessages,
    refreshChats,
    refreshMatches,
    setActiveLiveChat,
    setMessagesForThread,
    setConversations,
    showToast,
  ]);

  const activeThread =
    conversations.find((c) => c.id === activeId) ??
    (liveThread?.id === activeId ? liveThread : null);
  const messages = activeId ? messagesCache[activeId] ?? [] : [];
  const nextCursor = activeId ? nextCursorByThread[activeId] ?? null : null;
  const isUnacceptedLive = Boolean(
    activeThread &&
      !activeThread.isConnected &&
      connectionState.status !== "CONNECTED" &&
      !endedByPeer
  );

  useEffect(() => {
    if (skipAutoScrollRef.current) {
      skipAutoScrollRef.current = false;
      prevMsgCountRef.current = messages.length;
      return;
    }
    if (messages.length > prevMsgCountRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
    prevMsgCountRef.current = messages.length;
  }, [messages.length, activeId]);

  useEffect(() => {
    if (isUnacceptedLive && activeThread) {
      setActiveLiveChat({
        conversationId: activeThread.id,
        peerName: activeThread.peer.profile?.displayName ?? "your match",
      });
    } else {
      setActiveLiveChat(null);
    }
    return () => {
      setActiveLiveChat(null);
    };
  }, [isUnacceptedLive, activeThread, setActiveLiveChat]);

  useEffect(() => {
    if (!isUnacceptedLive) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isUnacceptedLive]);

  if (!authLoading && !user) {
    const previewAvatar = resolveAvatarUrl("female-2") || DEFAULT_AVATAR;
    return (
      <div className="flex min-h-[calc(100dvh-6rem)] flex-col md:min-h-[100dvh]">
        <TopHeader title="Chats" showBrand={false} />

        <div className="px-4 pb-3 md:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[#D978C7]/40 bg-[#F4DFF0]/60 p-3.5 text-xs">
            <div className="flex items-center gap-2 text-[#301B35]">
              <Lock className="h-4 w-4 shrink-0 text-[#D978C7]" />
              <span>
                <span className="font-bold">Preview Mode:</span> Live matches open direct chat first, then save once both accept.
              </span>
            </div>
            <Link
              href="/auth"
              className="rounded-full bg-[#D978C7] px-4 py-1.5 text-[11px] font-semibold text-white"
            >
              Sign Up to Chat
            </Link>
          </div>
        </div>

        <div className="flex flex-1 flex-col gap-4 px-4 pb-4 md:grid md:grid-cols-[300px_1fr] md:px-6">
          <section className="space-y-2.5">
            <div className="flex items-center gap-3 rounded-3xl border border-[#D978C7] bg-[#F4DFF0]/50 p-3">
              <img
                src={previewAvatar}
                alt="Preview match"
                className="h-12 w-12 shrink-0 rounded-full object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1 truncate text-sm font-bold text-[#301B35]">
                    Live Match Preview
                    <VerifiedBadge />
                  </span>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#D978C7]">
                    Preview
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-[#6D5E70]">
                  ☕ Coffee or chai person?
                </p>
              </div>
            </div>
          </section>

          <section className="flex flex-1 flex-col overflow-hidden rounded-3xl border border-[#E8D7F0] bg-white">
            <div className="flex items-center justify-between border-b border-[#E8D7F0] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={previewAvatar}
                  alt="Live Match Preview"
                  className="h-10 w-10 rounded-full object-cover"
                />
                <div>
                  <span className="text-sm font-bold text-[#301B35]">
                    Live Match Preview
                  </span>
                  <p className="text-[11px] text-[#6D5E70]">
                    100% Free Real-Time Chat
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-[#FBF5FA] px-3 py-1 text-[11px] font-semibold text-[#D978C7]">
                Sample UI
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E8D7F0]/70 bg-[#FBF5FA] px-4 py-2 text-[11px]">
              <Sparkles className="h-3 w-3 text-[#D978C7]" />
              <span className="font-semibold text-[#301B35]">
                Common interests &amp; 1-tap icebreakers appear here
              </span>
            </div>

            <div className="flex-1 space-y-2.5 bg-[#FBF5FA]/60 p-4 text-sm">
              <div className="flex justify-start">
                <div className="max-w-[78%] rounded-2xl rounded-bl-sm border border-[#E8D7F0] bg-white px-4 py-2.5 text-[#301B35]">
                  👋 Hey! Love that we matched on music &amp; coffee.
                </div>
              </div>
              <div className="flex justify-end">
                <div className="max-w-[78%] rounded-2xl rounded-br-sm bg-[#D978C7] px-4 py-2.5 text-white">
                  Same here! Want to stay connected in Matches?
                </div>
              </div>
            </div>

            <div className="border-t border-[#E8D7F0] bg-white p-3">
              <Link
                href="/auth"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#D978C7] py-2.5 text-xs font-semibold text-white"
              >
                <Lock className="h-3.5 w-3.5" />
                Sign In / Create Free Account to Unlock Real Chat
              </Link>
            </div>
          </section>
        </div>
      </div>
    );
  }

  async function loadOlderMessages() {
    if (!activeId || !nextCursor || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await frienlyApi.chats.messages(activeId, nextCursor);
      skipAutoScrollRef.current = true;
      setMessagesForThread(activeId, (prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const older = res.messages.filter((m) => !seen.has(m.id));
        return [...older, ...prev];
      });
      setNextCursorByThread((prev) => ({
        ...prev,
        [activeId]: res.nextCursor ?? null,
      }));
    } finally {
      setLoadingOlder(false);
    }
  }

  function requestSwitchThread(nextId: string | null) {
    if (isUnacceptedLive && nextId !== activeId) {
      setEndConfirmTarget({ nextId });
      return;
    }
    setEndedByPeer(false);
    setActiveId(nextId);
    if (!nextId) {
      setLiveThread(null);
      router.replace("/chats");
    }
  }

  async function confirmEndLiveChat(override?: {
    nextId?: string | null;
    redirectHome?: boolean;
    nextMatchMode?: "friend" | "dating";
    skipPeerId?: string;
  }) {
    if (!activeThread || endingChat) return;
    setEndingChat(true);
    const target = override ?? endConfirmTarget;
    try {
      await frienlyApi.chats.endLiveChat(activeThread.id).catch(() => {});
      setActiveLiveChat(null);
      setLiveThread(null);
      setEndedByPeer(false);
      setEndConfirmTarget(null);
      void refreshChats();
      if (target?.nextMatchMode) {
        setActiveId(null);
        const skipParam = target.skipPeerId
          ? `&skip=${encodeURIComponent(target.skipPeerId)}`
          : "";
        router.push(`/?autoMatch=${target.nextMatchMode}${skipParam}`);
      } else if (target?.redirectHome) {
        showToast("Live chat ended");
        setActiveId(null);
        router.push("/");
      } else {
        showToast("Live chat ended");
        const nextId = target?.nextId ?? null;
        setActiveId(nextId);
        if (!nextId) {
          router.replace("/chats");
        }
      }
    } finally {
      setEndingChat(false);
    }
  }

  async function handleConnectionAction(action: "SEND" | "ACCEPT" | "DECLINE") {
    if (!activeThread || reqBusy || endedByPeer) return;
    setReqBusy(true);
    try {
      const res = await frienlyApi.chats.connectionAction(
        activeThread.id,
        action
      );
      setConnectionState(res.connection);
      if (res.connection.status === "CONNECTED") {
        setLiveThread((prev) =>
          prev && prev.id === activeThread.id
            ? { ...prev, isConnected: true }
            : prev
        );
        showToast("Chat saved & added to your Matches!");
        void refreshMatches();
        void refreshChats();
      } else if (action === "SEND") {
        showToast("Request sent!");
      } else {
        showToast("Request declined");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Action failed");
    } finally {
      setReqBusy(false);
    }
  }

  async function sendBody(rawText: string) {
    if (!activeThread || !rawText.trim() || !user || endedByPeer) return;
    const text = rawText.trim();

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const optimistic: ChatMessage = {
      id: tempId,
      conversationId: activeThread.id,
      senderId: user.id,
      body: text,
      imageUrl: null,
      readAt: null,
      createdAt: new Date().toISOString(),
    };
    setMessagesForThread(activeThread.id, (prev) => [...prev, optimistic]);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeThread.id ? { ...c, lastMessage: optimistic } : c
      )
    );

    const socket = getChatSocket();
    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    socket.emit("typing:stop", { conversationId: activeThread.id });

    if (socket.connected) {
      socket.emit(
        "message:send",
        { conversationId: activeThread.id, body: text },
        (ack?: { ok?: boolean; message?: ChatMessage; error?: string }) => {
          if (ack?.ok && ack.message) {
            const saved = ack.message;
            setMessagesForThread(activeThread.id, (prev) =>
              mergeMessage(prev, saved, tempId)
            );
          } else if (ack?.error) {
            setMessagesForThread(activeThread.id, (prev) =>
              prev.filter((m) => m.id !== tempId)
            );
            showToast(ack.error);
          }
        }
      );
      return;
    }

    try {
      const res = await frienlyApi.chats.send(activeThread.id, text);
      setMessagesForThread(activeThread.id, (prev) =>
        mergeMessage(prev, res.message, tempId)
      );
    } catch (err) {
      setMessagesForThread(activeThread.id, (prev) =>
        prev.filter((m) => m.id !== tempId)
      );
      showToast(err instanceof Error ? err.message : "Failed to send message");
    }
  }

  function handleSend(e: React.FormEvent) {
    e.preventDefault();
    const text = draft;
    setDraft("");
    void sendBody(text);
  }

  function handleDraftChange(val: string) {
    setDraft(val);
    if (!activeThread) return;
    const socket = getChatSocket();
    const now = Date.now();
    if (now - lastTypingEmitRef.current > 1200) {
      lastTypingEmitRef.current = now;
      socket.emit("typing:start", { conversationId: activeThread.id });
    }
    if (typingStopTimerRef.current) {
      clearTimeout(typingStopTimerRef.current);
    }
    typingStopTimerRef.current = setTimeout(() => {
      socket.emit("typing:stop", { conversationId: activeThread.id });
    }, 1500);
  }

  const sharedInterests =
    liveThread?.id === activeThread?.id ? liveThread?.sharedInterests ?? [] : [];
  const personalizedIcebreakers =
    sharedInterests.length > 0
      ? [
          ...sharedInterests
            .slice(0, 2)
            .map((tag) => `✨ We both like ${tag} — what got you into it?`),
          ...QUICK_ICEBREAKERS.slice(0, 2),
        ]
      : QUICK_ICEBREAKERS;

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] flex-col md:min-h-[100dvh]">
      <div className={activeThread ? "hidden md:block" : "block"}>
        <TopHeader title="Chats" showBrand={false} />
      </div>

      <div className="flex flex-1 flex-col gap-4 px-4 pb-4 md:grid md:grid-cols-[300px_1fr] md:px-6">
        <section
          aria-label="Conversations"
          className={`${activeThread ? "hidden md:block" : "block"} space-y-2.5`}
        >
          {authLoading || (!chatsLoaded && conversations.length === 0) ? (
            <LoadingSkeleton count={2} />
          ) : conversations.length === 0 ? (
            <EmptyState
              title="No saved chats yet"
              description="Accept a Friend or Match request during Smart Match to save chats here."
            />
          ) : (
            conversations.map((thread) => {
              const isSelected = activeThread?.id === thread.id;
              const name = thread.peer.profile?.displayName ?? "Member";
              const avatar =
                resolveAvatarUrl(thread.peer.avatarId) ||
                thread.peer.photos[0]?.url ||
                DEFAULT_AVATAR;
              const isVerified =
                thread.peer.verification?.livenessStatus === "APPROVED" ||
                Boolean(thread.peer.verification?.phoneVerified);
              return (
                <button
                  key={thread.id}
                  type="button"
                  onClick={() => requestSwitchThread(thread.id)}
                  className={`flex w-full items-center gap-3 rounded-3xl border p-3 text-left transition active:scale-[0.99] ${
                    isSelected
                      ? "border-[#D978C7] bg-[#F4DFF0]/60"
                      : "border-[#E8D7F0] bg-white hover:border-[#D978C7]/60"
                  }`}
                >
                  <img
                    src={avatar}
                    alt={name}
                    className="h-12 w-12 shrink-0 rounded-full object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 truncate">
                        <span className="truncate text-sm font-bold text-[#301B35]">
                          {name}
                        </span>
                        {isVerified && <VerifiedBadge />}
                      </div>
                      <span className="rounded-full bg-[#FBF5FA] px-2 py-0.5 text-[10px] font-semibold text-[#D978C7] capitalize">
                        {thread.mode.toLowerCase()}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#8A7C8D]">
                      {thread.lastMessage
                        ? thread.lastMessage.body
                        : "Say hello to start chatting"}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </section>

        <section
          aria-label="Active chat"
          className={`${
            activeThread ? "flex" : "hidden md:flex"
          } flex-1 flex-col overflow-hidden rounded-3xl border border-[#E8D7F0] bg-white`}
        >
          {!activeThread ? (
            <div className="flex flex-1 items-center justify-center p-6">
              <EmptyState
                title="Select a saved chat"
                description="Only accepted Friend and Dating matches are saved here."
              />
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-[#E8D7F0] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label="Back to chats"
                    onClick={() => requestSwitchThread(null)}
                    className="rounded-full bg-[#FBF5FA] p-2 text-[#301B35] md:hidden"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <img
                    src={
                      resolveAvatarUrl(activeThread.peer.avatarId) ||
                      activeThread.peer.photos[0]?.url ||
                      DEFAULT_AVATAR
                    }
                    alt={activeThread.peer.profile?.displayName ?? "Member"}
                    className="h-10 w-10 rounded-full object-cover"
                  />
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-[#301B35]">
                        {activeThread.peer.profile?.displayName ?? "Member"}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#8A7C8D]">
                      {endedByPeer
                        ? "Chat ended"
                        : typingUserId
                          ? "Typing..."
                          : activeThread.mode === "DATING"
                            ? "Dating Mode"
                            : "Friend Mode"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {isUnacceptedLive && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          void confirmEndLiveChat({
                            nextMatchMode:
                              activeThread.mode === "DATING"
                                ? "dating"
                                : "friend",
                            skipPeerId: activeThread.peer.id,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-[#E8D7F0] bg-[#FBF5FA] px-3 py-1.5 text-[11px] font-semibold text-[#301B35] transition hover:border-[#D978C7]"
                      >
                        <SkipForward className="h-3.5 w-3.5 text-[#D978C7]" />
                        Next
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEndConfirmTarget({ redirectHome: true })
                        }
                        className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-1.5 text-[11px] font-semibold text-rose-600 transition hover:bg-rose-100"
                      >
                        <PhoneOff className="h-3.5 w-3.5" />
                        End
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    aria-label="Report conversation"
                    onClick={async () => {
                      await frienlyApi.safety.report(
                        activeThread.peer.id,
                        "Chat safety report"
                      );
                      showToast("Report submitted");
                    }}
                    className="rounded-full p-2 text-[#8A7C8D] hover:bg-[#FBF5FA] hover:text-[#301B35]"
                  >
                    <Flag className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Block user"
                    onClick={async () => {
                      setConversations((prev) =>
                        prev.filter((c) => c.id !== activeThread.id)
                      );
                      setLiveThread(null);
                      setActiveLiveChat(null);
                      setActiveId(null);
                      showToast("User blocked");
                      await frienlyApi.safety.block(activeThread.peer.id);
                    }}
                    className="rounded-full p-2 text-rose-500 hover:bg-rose-50"
                  >
                    <ShieldBan className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-b border-[#E8D7F0] bg-[#FBF5FA] px-4 py-2 text-xs">
                {endedByPeer ? (
                  <>
                    <span className="font-semibold text-rose-600">
                      {activeThread.peer.profile?.displayName} ended this live chat.
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const peerId = activeThread.peer.id;
                        const nextMode = activeThread.mode.toLowerCase();
                        setLiveThread(null);
                        setActiveId(null);
                        router.push(
                          `/?autoMatch=${nextMode}&skip=${encodeURIComponent(peerId)}`
                        );
                      }}
                      className="shrink-0 rounded-full bg-[#D978C7] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      Find Next Match
                    </button>
                  </>
                ) : connectionState.status === "CONNECTED" ? (
                  <span className="inline-flex items-center gap-1 font-semibold text-[#36B982]">
                    <Check className="h-3.5 w-3.5" />
                    Saved in Chats & Matches
                  </span>
                ) : connectionState.status === "REQUEST_SENT" ? (
                  <span className="font-medium text-[#8A7C8D]">
                    {activeThread.mode === "FRIEND"
                      ? "Friend request sent — waiting for acceptance to save chat"
                      : "Match request sent — waiting for acceptance to save chat"}
                  </span>
                ) : connectionState.status === "REQUEST_RECEIVED" ? (
                  <>
                    <span className="font-semibold text-[#301B35]">
                      {activeThread.peer.profile?.displayName} wants to save this chat & match
                    </span>
                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        disabled={reqBusy}
                        onClick={() => void handleConnectionAction("DECLINE")}
                        className="rounded-full border border-[#E8D7F0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#8A7C8D]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={reqBusy}
                        onClick={() => void handleConnectionAction("ACCEPT")}
                        className="rounded-full bg-[#36B982] px-3 py-1 text-[11px] font-semibold text-white"
                      >
                        Accept
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <span className="text-[#8A7C8D]">
                      Live chat (not saved until request accepted)
                    </span>
                    <button
                      type="button"
                      disabled={reqBusy}
                      onClick={() => void handleConnectionAction("SEND")}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#D978C7] px-3 py-1 text-[11px] font-semibold text-white"
                    >
                      <UserPlus className="h-3 w-3" />
                      {activeThread.mode === "FRIEND"
                        ? "Send Friend Request"
                        : "Send Match Request"}
                    </button>
                  </>
                )}
              </div>

              {sharedInterests.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 border-b border-[#E8D7F0]/70 bg-white px-4 py-2 text-[11px] text-[#301B35]">
                  <span className="inline-flex items-center gap-1 font-semibold text-[#D978C7]">
                    <Sparkles className="h-3 w-3" />
                    Common:
                  </span>
                  {sharedInterests.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-full bg-[#F4DFF0] px-2.5 py-0.5 font-medium"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex-1 space-y-2.5 overflow-y-auto bg-[#FBF5FA]/60 p-4">
                {nextCursor && (
                  <div className="flex justify-center pb-2">
                    <button
                      type="button"
                      disabled={loadingOlder}
                      onClick={() => void loadOlderMessages()}
                      className="rounded-full border border-[#E8D7F0] bg-white px-3.5 py-1 text-[11px] font-semibold text-[#8A7C8D] hover:text-[#301B35]"
                    >
                      {loadingOlder ? "Loading..." : "Load older messages"}
                    </button>
                  </div>
                )}

                {loadingMessages && messages.length === 0 ? (
                  <p className="py-10 text-center text-xs text-[#8A7C8D]">
                    Loading messages...
                  </p>
                ) : messages.length === 0 ? (
                  <div className="space-y-3 py-6 text-center">
                    <p className="text-xs text-[#8A7C8D]">
                      Live in {activeThread.mode.toLowerCase()} mode. Tap an
                      icebreaker to start!
                    </p>
                    {!endedByPeer && (
                      <div className="flex flex-wrap justify-center gap-1.5">
                        {personalizedIcebreakers.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => void sendBody(prompt)}
                            className="rounded-full border border-[#E8D7F0] bg-white px-3 py-1.5 text-xs font-medium text-[#301B35] shadow-2xs transition hover:border-[#D978C7]"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderId === user?.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-[0_2px_8px_rgba(48,27,53,0.05)] ${
                            isMine
                              ? "rounded-br-sm bg-gradient-to-br from-[#DF82CD] to-[#CA66B8] text-white"
                              : "rounded-bl-sm border border-[#E8D7F0] bg-white text-[#301B35]"
                          }`}
                        >
                          {msg.body}
                        </div>
                        <span className="mt-1 inline-flex items-center gap-1 px-1 text-[10px] text-[#8A7C8D]">
                          {new Date(msg.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                          {isMine &&
                            (msg.readAt ? (
                              <CheckCheck className="h-3 w-3 text-[#36B982]" />
                            ) : (
                              <Check className="h-3 w-3 text-[#8A7C8D]" />
                            ))}
                        </span>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {endedByPeer ? (
                <div className="border-t border-[#E8D7F0] bg-white p-3 text-center text-xs text-[#8A7C8D]">
                  This live chat has ended.
                </div>
              ) : (
                <div className="border-t border-[#E8D7F0] bg-white">
                  <div className="flex gap-1.5 overflow-x-auto px-3 pt-2">
                    {QUICK_REACTIONS.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => void sendBody(item)}
                        className="shrink-0 rounded-full border border-[#E8D7F0] bg-[#FBF5FA] px-2.5 py-1 text-[11px] font-medium text-[#301B35] hover:border-[#D978C7]"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={handleSend}
                    className="pb-safe flex items-center gap-2 p-3"
                  >
                    <input
                      type="text"
                      value={draft}
                      onChange={(e) => handleDraftChange(e.target.value)}
                      placeholder="Write a message..."
                      className="flex-1 rounded-full border border-[#E8D7F0] bg-[#FBF5FA] px-4 py-2.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
                    />
                    <button
                      type="submit"
                      disabled={!draft.trim()}
                      aria-label="Send message"
                      className="flex h-10 w-10 items-center justify-center rounded-full bg-[#D978C7] text-white disabled:opacity-45"
                    >
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                </div>
              )}
            </>
          )}
        </section>
      </div>

      {endConfirmTarget && activeThread && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#301B35]/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center gap-2.5 text-amber-600">
              <AlertTriangle className="h-5 w-5 shrink-0" />
              <h3 className="text-base font-bold text-[#301B35]">
                End live chat?
              </h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#8A7C8D]">
              You haven&apos;t accepted a request with{" "}
              <span className="font-semibold text-[#301B35]">
                {activeThread.peer.profile?.displayName ?? "this match"}
              </span>{" "}
              yet. If you leave or end now, you can lose this like/match and the
              chat will not be saved.
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={endingChat}
                onClick={() => setEndConfirmTarget(null)}
                className="flex-1 rounded-full bg-[#D978C7] py-2.5 text-xs font-semibold text-white"
              >
                Keep Chatting
              </button>
              <button
                type="button"
                disabled={endingChat}
                onClick={() => void confirmEndLiveChat()}
                className="flex-1 rounded-full border border-rose-200 bg-rose-50 py-2.5 text-xs font-semibold text-rose-600"
              >
                {endingChat ? "Ending..." : "End Chat"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ChatsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-sm text-[#8A7C8D]">Loading chats...</div>}>
      <ChatsContent />
    </Suspense>
  );
}
