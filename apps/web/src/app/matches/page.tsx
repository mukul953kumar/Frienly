"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Heart, Lock, MessageCircle, X } from "lucide-react";
import { MatchCard } from "@/components/cards";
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
import type { AppMode } from "@/types";

export default function MatchesPage() {
  const router = useRouter();
  const {
    user,
    authLoading,
    connections,
    setConnections,
    incomingRequests,
    setIncomingRequests,
    matchesLoaded,
    refreshMatches,
    setConversations,
    refreshChats,
    showToast,
  } = useAppState();
  const [filterMode, setFilterMode] = useState<"all" | AppMode>("all");

  useEffect(() => {
    if (user) {
      void refreshMatches();
    }
  }, [user, refreshMatches]);

  if (!authLoading && !user) {
    const sampleCards = [
      {
        id: "preview-1",
        name: "Sample Friend",
        modeLabel: "Friend",
        avatar: resolveAvatarUrl("female-1") || DEFAULT_AVATAR,
        tags: ["☕ Coffee", "🎵 Music"],
      },
      {
        id: "preview-2",
        name: "Sample Date",
        modeLabel: "Dating",
        avatar: resolveAvatarUrl("male-2") || DEFAULT_AVATAR,
        tags: ["✈️ Travel", "📷 Photos"],
      },
    ];

    return (
      <div className="space-y-4 pb-6">
        <TopHeader title="Matches" showBrand={false} />

        <div className="px-4 md:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-3xl border border-[#D978C7]/40 bg-[#F4DFF0]/60 p-3.5 text-xs">
            <div className="flex items-center gap-2 text-[#301B35]">
              <Lock className="h-4 w-4 shrink-0 text-[#D978C7]" />
              <span>
                <span className="font-bold">Preview Mode:</span> Only accepted friends &amp; mutual matches appear here.
              </span>
            </div>
            <Link
              href="/auth"
              className="rounded-full bg-[#D978C7] px-4 py-1.5 text-[11px] font-semibold text-white"
            >
              Sign Up Free
            </Link>
          </div>
        </div>

        <div className="px-4 md:px-6">
          <div className="grid grid-cols-3 rounded-full bg-[#F4DFF0] p-1 text-xs font-semibold">
            {(["all", "friend", "dating"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilterMode(tab)}
                className={`rounded-full py-2 capitalize transition ${
                  filterMode === tab
                    ? "bg-white text-[#301B35] shadow-xs"
                    : "text-[#8A7C8D]"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3.5 px-4 sm:grid-cols-3 md:px-6">
          {sampleCards
            .filter(
              (c) =>
                filterMode === "all" ||
                c.modeLabel.toLowerCase() === filterMode
            )
            .map((item) => (
              <div
                key={item.id}
                className="overflow-hidden rounded-[24px] border border-[#E8D7F0] bg-white p-3 text-center"
              >
                <div className="relative mx-auto h-24 w-24 overflow-hidden rounded-full border-2 border-[#E8D7F0] bg-[#FBF5FA]">
                  <img
                    src={item.avatar}
                    alt={item.name}
                    className="h-full w-full object-cover opacity-90"
                  />
                </div>
                <div className="mt-2 flex items-center justify-center gap-1">
                  <span className="text-sm font-bold text-[#301B35]">
                    {item.name}
                  </span>
                  <VerifiedBadge />
                </div>
                <p className="text-[11px] text-[#6D5E70]">{item.modeLabel} Preview</p>
                <div className="mt-2 flex flex-wrap justify-center gap-1">
                  {item.tags.map((t) => (
                    <span
                      key={t}
                      className="rounded-full bg-[#FBF5FA] px-2 py-0.5 text-[10px] text-[#301B35]"
                    >
                      {t}
                    </span>
                  ))}
                </div>
                <Link
                  href="/auth"
                  className="mt-3 inline-flex w-full items-center justify-center gap-1 rounded-full bg-[#F4DFF0] py-2 text-[11px] font-semibold text-[#301B35]"
                >
                  <Lock className="h-3 w-3 text-[#D978C7]" />
                  Join to Connect
                </Link>
              </div>
            ))}
        </div>
      </div>
    );
  }

  const visible =
    filterMode === "all"
      ? connections
      : connections.filter((c) => c.mode === filterMode);

  const datingCount = connections.filter((c) => c.mode === "dating").length;
  const friendCount = connections.filter((c) => c.mode === "friend").length;

  return (
    <div className="space-y-4 pb-6">
      <TopHeader title="Matches" showBrand={false} />

      <div className="px-4 md:px-6">
        <div className="grid grid-cols-3 rounded-full bg-[#F4DFF0] p-1 text-xs font-semibold">
          {(["all", "friend", "dating"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterMode(tab)}
              className={`rounded-full py-2 capitalize transition ${
                filterMode === tab
                  ? "bg-white text-[#301B35] shadow-xs"
                  : "text-[#8A7C8D] hover:text-[#301B35]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <section className="grid grid-cols-2 gap-3 px-4 md:px-6">
        <button
          type="button"
          onClick={() => setFilterMode((f) => (f === "dating" ? "all" : "dating"))}
          className={`flex items-center gap-3 rounded-3xl border p-3 text-left transition ${
            filterMode === "dating"
              ? "border-[#D978C7] bg-gradient-to-br from-white to-[#F4DFF0] shadow-xs"
              : "border-[#E8D7F0] bg-white hover:border-[#D978C7]/60"
          }`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#F4DFF0]">
            <Heart className="h-5 w-5 fill-[#D978C7] text-[#D978C7]" />
          </div>
          <div>
            <p className="text-base leading-tight font-extrabold text-[#301B35]">
              {datingCount}
            </p>
            <p className="text-[11px] font-semibold text-[#8A7C8D]">
              Dating Matches
            </p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFilterMode((f) => (f === "friend" ? "all" : "friend"))}
          className={`flex items-center gap-3 rounded-3xl border p-3 text-left transition ${
            filterMode === "friend"
              ? "border-[#D978C7] bg-gradient-to-br from-white to-[#F4DFF0] shadow-xs"
              : "border-[#E8D7F0] bg-white hover:border-[#D978C7]/60"
          }`}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E8D7F0]/70">
            <MessageCircle className="h-5 w-5 fill-[#D978C7]/25 text-[#D978C7]" />
          </div>
          <div>
            <p className="text-base leading-tight font-extrabold text-[#301B35]">
              {friendCount}
            </p>
            <p className="text-[11px] font-semibold text-[#8A7C8D]">
              Friends
            </p>
          </div>
        </button>
      </section>

      {incomingRequests.length > 0 && (
        <section className="space-y-2.5 px-4 md:px-6">
          <h2 className="text-sm font-bold text-[#301B35]">
            Friend Requests ({incomingRequests.length})
          </h2>
          <div className="space-y-2">
            {incomingRequests.map((req) => (
              <div
                key={req.id}
                className="flex items-center justify-between gap-3 rounded-3xl border border-[#E8D7F0] bg-white p-3"
              >
                <div className="flex items-center gap-3">
                  <img
                    src={
                      resolveAvatarUrl(req.sender.avatarId) ||
                      req.sender.photos[0]?.url ||
                      DEFAULT_AVATAR
                    }
                    alt={req.sender.profile?.displayName ?? "Member"}
                    className="h-11 w-11 rounded-full object-cover"
                  />
                  <div>
                    <p className="text-sm font-bold text-[#301B35]">
                      {req.sender.profile?.displayName ?? "Member"}
                    </p>
                    <p className="text-xs text-[#8A7C8D]">
                      {req.sender.profile?.area ||
                        req.sender.profile?.city ||
                        "Friend Mode"}
                    </p>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    aria-label="Decline request"
                    onClick={async () => {
                      const snapshot = incomingRequests;
                      setIncomingRequests((prev) =>
                        prev.filter((r) => r.id !== req.id)
                      );
                      showToast("Request declined");
                      try {
                        await frienlyApi.friends.respond(req.id, "REJECT");
                      } catch {
                        setIncomingRequests(snapshot);
                        showToast("Could not decline request");
                      }
                    }}
                    className="rounded-full border border-[#E8D7F0] p-2 text-[#8A7C8D] active:scale-95"
                  >
                    <X className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Accept request"
                    onClick={async () => {
                      const snapshot = incomingRequests;
                      setIncomingRequests((prev) =>
                        prev.filter((r) => r.id !== req.id)
                      );
                      showToast("Friend connected!");
                      try {
                        const res = await frienlyApi.friends.respond(
                          req.id,
                          "ACCEPT"
                        );
                        void refreshMatches(true);
                        void refreshChats(true);
                        if (res.conversationId) {
                          showToast("Connected! Opening chat...");
                          router.push(`/chats?thread=${res.conversationId}`);
                        }
                      } catch {
                        setIncomingRequests(snapshot);
                        showToast("Could not accept request");
                      }
                    }}
                    className="rounded-full bg-[#D978C7] p-2 text-white active:scale-95"
                  >
                    <Check className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="px-4 md:px-6">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-bold text-[#301B35]">
            Your Matches <span className="text-[#D978C7]">{visible.length}</span>
          </h2>
        </div>

        {authLoading || (!matchesLoaded && connections.length === 0) ? (
          <LoadingSkeleton count={4} />
        ) : visible.length === 0 ? (
          <EmptyState
            title="No matches yet"
            description="Run Smart Match to connect with compatible people in this mode."
            actionLabel="Go to Smart Match"
            onAction={() => router.push("/")}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3">
            {visible.map((connection) => (
              <MatchCard
                key={`${connection.mode}-${connection.connectionId}`}
                connection={connection}
                onChat={(conversationId) =>
                  router.push(`/chats?thread=${conversationId}`)
                }
                onRemove={async (item) => {
                  const snapshot = connections;
                  setConnections((prev) =>
                    prev.filter(
                      (c) =>
                        c.connectionId !== item.connectionId ||
                        c.mode !== item.mode
                    )
                  );
                  if (item.conversationId) {
                    setConversations((prev) =>
                      prev.filter((c) => c.id !== item.conversationId)
                    );
                  }
                  showToast("Connection removed");
                  try {
                    if (item.mode === "dating") {
                      await frienlyApi.dating.unmatch(item.connectionId);
                    } else {
                      await frienlyApi.friends.disconnect(item.connectionId);
                    }
                    void refreshChats(true);
                  } catch {
                    setConnections(snapshot);
                    void refreshChats(true);
                    showToast("Failed to remove connection");
                  }
                }}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
