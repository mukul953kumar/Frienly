"use client";

import { Heart, MessageCircle, UserPlus } from "lucide-react";
import { VerifiedBadge } from "@/components/ui-primitives";
import { resolveAvatarUrl } from "@/lib/avatars";
import { DEFAULT_AVATAR } from "@/lib/constants";
import type { MatchConnection } from "@/types";

export function MatchCard({
  connection,
  onChat,
  onRemove,
}: {
  connection: MatchConnection;
  onChat: (conversationId: string) => void;
  onRemove: (connection: MatchConnection) => void;
}) {
  const { user, mode, conversationId } = connection;
  const photo =
    resolveAvatarUrl(user.avatarId) || user.photos[0]?.url || DEFAULT_AVATAR;
  const name = user.profile?.displayName ?? "Member";
  const locationLabel = user.profile?.city || user.profile?.area || "Member";
  const badgeText =
    user.interests.length > 0
      ? `${user.interests.length} interests`
      : mode === "friend"
        ? "Friend connection"
        : "Mutual match";

  return (
    <div className="space-y-1.5">
      <div className="relative overflow-hidden rounded-[24px] border-2 border-[#D978C7]/45 bg-white shadow-xs transition duration-200 hover:-translate-y-0.5 hover:shadow-md">
        <div className="relative aspect-[3/4] w-full overflow-hidden">
          <img src={photo} alt={name} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#301B35]/85 via-transparent to-transparent" />

          <div className="absolute inset-x-0 top-0 flex justify-center">
            <span className="rounded-b-xl bg-[#D978C7] px-3 py-1 text-[10px] font-semibold text-white shadow-xs">
              {badgeText}
            </span>
          </div>

          <div className="absolute inset-x-2.5 bottom-2.5 flex flex-col items-center text-center text-white">
            <div className="flex items-center gap-1.5 text-sm font-semibold">
              <span>
                {name}, {user.age}
              </span>
              {user.verified && <VerifiedBadge />}
            </div>
            <span className="text-[10px] tracking-wider text-white/80 uppercase">
              {locationLabel}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 bg-white px-3 py-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#8A7C8D]">
            {mode === "dating" ? (
              <Heart className="h-3.5 w-3.5 text-[#D978C7]" />
            ) : (
              <UserPlus className="h-3.5 w-3.5 text-[#D978C7]" />
            )}
            {mode === "dating" ? "Dating" : "Friend"}
          </span>
          {conversationId && (
            <button
              type="button"
              onClick={() => onChat(conversationId)}
              className="inline-flex items-center gap-1 rounded-full bg-[#F4DFF0] px-3 py-1 text-xs font-semibold text-[#301B35] transition hover:bg-[#D978C7] hover:text-white"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              Chat
            </button>
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => onRemove(connection)}
        className="w-full text-center text-[11px] font-medium text-[#8A7C8D] hover:text-rose-600"
      >
        Remove connection
      </button>
    </div>
  );
}
