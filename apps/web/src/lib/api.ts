import type {
  AuthUser,
  ChatConnectionState,
  ChatConversation,
  ChatMessage,
  DiscoveryCandidate,
  IncomingFriendRequest,
  InterestTag,
  NotificationItem,
} from "@/types";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api/v1";
const TOKEN_STORAGE_KEY = "frienly_session_token";

export function getStoredSessionToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredSessionToken(token: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (token) window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getStoredSessionToken();
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const payload = await res.json().catch(() => ({}));
  if (res.status === 401 && path === "/auth/me") {
    setStoredSessionToken(null);
  }
  if (!res.ok) {
    throw new Error(payload?.error?.message ?? "Request failed");
  }
  return payload as T;
}

export const frienlyApi = {
  auth: {
    config: () =>
      apiRequest<{ googleEnabled: boolean; emailOtpRequired: boolean }>(
        "/auth/config"
      ),
    sendEmailOtp: (
      email: string,
      purpose: "REGISTER" | "VERIFY" | "RESET_PASSWORD"
    ) =>
      apiRequest<{
        sent: boolean;
        cooldownSeconds: number;
        expiresInSeconds: number;
      }>("/auth/send-email-otp", {
        method: "POST",
        body: JSON.stringify({ email, purpose }),
      }),
    verifyEmailOtp: (code: string) =>
      apiRequest<{
        verified: boolean;
        verification: AuthUser["verification"];
      }>("/auth/verify-email-otp", {
        method: "POST",
        body: JSON.stringify({ code }),
      }),
    verifyRegisterOtp: (email: string, code: string) =>
      apiRequest<{
        verified: boolean;
        verificationToken: string;
      }>("/auth/verify-register-otp", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      }),
    verifyResetOtp: (email: string, code: string) =>
      apiRequest<{
        verified: boolean;
        verificationToken: string;
      }>("/auth/verify-reset-otp", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      }),
    resetPassword: (input: {
      email: string;
      otpCode?: string;
      verificationToken?: string;
      newPassword: string;
    }) =>
      apiRequest<{ reset: boolean }>("/auth/reset-password", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    register: async (input: {
      email: string;
      password: string;
      dob: string;
      displayName: string;
      gender?: string;
      interestedIn?: string[];
      friendEnabled: boolean;
      datingEnabled: boolean;
      acceptTerms: true;
      otpCode?: string;
      verificationToken?: string;
    }) => {
      const res = await apiRequest<{ user: AuthUser; sessionToken?: string }>(
        "/auth/register",
        {
          method: "POST",
          body: JSON.stringify(input),
        }
      );
      if (res.sessionToken) setStoredSessionToken(res.sessionToken);
      return res;
    },
    login: async (target: string, password: string) => {
      const res = await apiRequest<{ user: AuthUser; sessionToken?: string }>(
        "/auth/login",
        {
          method: "POST",
          body: JSON.stringify({ target, password }),
        }
      );
      if (res.sessionToken) setStoredSessionToken(res.sessionToken);
      return res;
    },
    google: async (input: {
      idToken: string;
      dob?: string;
      displayName?: string;
      gender?: string;
      interestedIn?: string[];
      friendEnabled?: boolean;
      datingEnabled?: boolean;
      acceptTerms?: boolean;
    }) => {
      const res = await apiRequest<
        | {
            needsOnboarding: true;
            googleProfile: { email: string; name: string; picture: string };
          }
        | { needsOnboarding: false; user: AuthUser; sessionToken?: string }
      >("/auth/google", {
        method: "POST",
        body: JSON.stringify(input),
      });
      if (!res.needsOnboarding && res.sessionToken) {
        setStoredSessionToken(res.sessionToken);
      }
      return res;
    },
    me: () =>
      apiRequest<{ user: AuthUser; notifications?: NotificationItem[] }>(
        "/auth/me"
      ),
    logout: async () => {
      try {
        return await apiRequest<{ loggedOut: boolean }>("/auth/logout", {
          method: "POST",
        });
      } finally {
        setStoredSessionToken(null);
      }
    },
    changePassword: (input: { currentPassword?: string; newPassword: string }) =>
      apiRequest<{ updated: boolean }>("/auth/change-password", {
        method: "POST",
        body: JSON.stringify(input),
      }),
  },
  profiles: {
    me: () =>
      apiRequest<{
        profile: AuthUser["profile"];
        age: number;
        modes: AuthUser["modes"];
        preferences: AuthUser["preferences"];
        photos: Array<{ id: string; url: string; position: number }>;
        interests: InterestTag[];
        verification: AuthUser["verification"];
      }>("/profiles/me"),
    updateMe: (patch: Record<string, unknown>) =>
      apiRequest("/profiles/me", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    updateModes: (modes: { friendEnabled: boolean; datingEnabled: boolean }) =>
      apiRequest("/profiles/me/modes", {
        method: "PATCH",
        body: JSON.stringify(modes),
      }),
    updatePreferences: (prefs: {
      friendInterestedIn?: string[];
      datingInterestedIn?: string[];
      ageMin?: number;
      ageMax?: number;
      maxDistanceKm?: number;
    }) =>
      apiRequest("/profiles/me/preferences", {
        method: "PATCH",
        body: JSON.stringify(prefs),
      }),
    updateInterests: (interests: Array<{ slug: string; label: string; emoji: string }>) =>
      apiRequest("/profiles/me/interests", {
        method: "PUT",
        body: JSON.stringify({ interests }),
      }),
    setAvatar: (avatarId: string) =>
      apiRequest<{ avatarId: string }>("/profiles/me/avatar", {
        method: "PUT",
        body: JSON.stringify({ avatarId }),
      }),
    deleteMe: async () => {
      try {
        return await apiRequest("/profiles/me", { method: "DELETE" });
      } finally {
        setStoredSessionToken(null);
      }
    },
  },
  discover: {
    presence: () =>
      apiRequest<{ onlineCount: number; liveQueueCount: number }>("/presence"),
    smartMatch: (mode: "friend" | "dating", params = "") =>
      apiRequest<{
        pick: DiscoveryCandidate | null;
        remainingCount: number;
        widerAvailableCount?: number;
        onlineCount?: number;
        liveQueueCount?: number;
      }>(
        `/smart-match?mode=${mode}${params ? `&${params}` : ""}`
      ),
    updateLocation: (input: {
      lat: number;
      lng: number;
      city: string;
      area: string;
      sharingEnabled: boolean;
    }) =>
      apiRequest("/locations/me", {
        method: "PUT",
        body: JSON.stringify(input),
      }),
  },
  friends: {
    sendRequest: (receiverId: string) =>
      apiRequest("/friends/requests", {
        method: "POST",
        body: JSON.stringify({ receiverId }),
      }),
    respond: (requestId: string, action: "ACCEPT" | "REJECT") =>
      apiRequest<{ conversationId?: string }>(`/friends/requests/${requestId}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      }),
    disconnect: (friendshipId: string) =>
      apiRequest(`/friends/${friendshipId}`, { method: "DELETE" }),
  },
  dating: {
    likeOrPass: (toUserId: string, isPass = false) =>
      apiRequest<{ matched: boolean; matchId?: string; conversationId?: string }>(
        "/dating/likes",
        {
          method: "POST",
          body: JSON.stringify({ toUserId, isPass }),
        }
      ),
    overview: () =>
      apiRequest<{
        friends: Array<{
          friendshipId: string;
          conversationId: string | null;
          user: {
            id: string;
            age: number;
            profile: { displayName: string; city: string; area: string } | null;
            photos: Array<{ url: string }>;
            interests: InterestTag[];
            verified: boolean;
          };
          createdAt: string;
        }>;
        incoming: IncomingFriendRequest[];
        matches: Array<{
          matchId: string;
          conversationId: string | null;
          user: {
            id: string;
            age: number;
            profile: { displayName: string; city: string; area: string } | null;
            photos: Array<{ url: string }>;
            interests: InterestTag[];
            verified: boolean;
          };
          createdAt: string;
        }>;
      }>("/dating/overview"),
    unmatch: (matchId: string) =>
      apiRequest(`/dating/matches/${matchId}`, { method: "DELETE" }),
  },
  chats: {
    list: () =>
      apiRequest<{ conversations: ChatConversation[] }>("/conversations"),
    messages: (conversationId: string, cursor?: string) =>
      apiRequest<{
        conversation?: ChatConversation;
        messages: ChatMessage[];
        connection: ChatConnectionState;
        nextCursor?: string | null;
      }>(
        cursor
          ? `/conversations/${conversationId}/messages?cursor=${encodeURIComponent(cursor)}`
          : `/conversations/${conversationId}/messages`
      ),
    endLiveChat: (conversationId: string) =>
      apiRequest<{ ended: boolean }>(`/conversations/${conversationId}/end`, {
        method: "POST",
      }),
    connectionAction: (
      conversationId: string,
      action: "SEND" | "ACCEPT" | "DECLINE"
    ) =>
      apiRequest<{ connection: ChatConnectionState }>(
        `/conversations/${conversationId}/request`,
        {
          method: "POST",
          body: JSON.stringify({ action }),
        }
      ),
    send: (conversationId: string, body: string) =>
      apiRequest<{ message: ChatMessage }>(
        `/conversations/${conversationId}/messages`,
        {
          method: "POST",
          body: JSON.stringify({ body }),
        }
      ),
    markRead: (conversationId: string) =>
      apiRequest(`/conversations/${conversationId}/read`, { method: "PATCH" }),
  },
  safety: {
    block: (targetUserId: string) =>
      apiRequest("/blocks", {
        method: "POST",
        body: JSON.stringify({ targetUserId }),
      }),
    report: (targetUserId: string, reason: string, details = "") =>
      apiRequest("/reports", {
        method: "POST",
        body: JSON.stringify({ targetUserId, reason, details }),
      }),
  },
  verification: {
    me: () =>
      apiRequest<{ verification: AuthUser["verification"]; gender: string | null }>(
        "/verification/me"
      ),
    submitSelfie: (selfieImage: string) =>
      apiRequest<{
        verified: boolean;
        detectedGender: "Man" | "Woman";
        confidence: number;
        verification: AuthUser["verification"];
      }>("/verification/selfie", {
        method: "POST",
        body: JSON.stringify({ selfieImage }),
      }),
  },
  notifications: {
    list: () => apiRequest<{ notifications: NotificationItem[] }>("/notifications"),
    readAll: () => apiRequest("/notifications/read-all", { method: "PATCH" }),
    pushConfig: () =>
      apiRequest<{ enabled: boolean; publicKey: string | null }>(
        "/notifications/push/vapid-public-key"
      ),
    subscribePush: (sub: {
      endpoint: string;
      keys: { p256dh: string; auth: string };
    }) =>
      apiRequest<{ subscribed: boolean }>("/notifications/push/subscribe", {
        method: "POST",
        body: JSON.stringify(sub),
      }),
    unsubscribePush: (endpoint: string) =>
      apiRequest<{ unsubscribed: boolean }>("/notifications/push/unsubscribe", {
        method: "POST",
        body: JSON.stringify({ endpoint }),
      }),
  },
  admin: {
    stats: () =>
      apiRequest<{
        stats: {
          totalUsers: number;
          activeUsers: number;
          friendModeUsers: number;
          datingModeUsers: number;
          pendingVerifications: number;
          approvedVerifications: number;
          openReports: number;
          suspendedUsers: number;
          bannedUsers: number;
        };
      }>("/admin/stats"),
    reports: () => apiRequest<{ reports: unknown[] }>("/admin/reports"),
    reviewReport: (id: string, status: "REVIEWED" | "DISMISSED", note = "") =>
      apiRequest(`/admin/reports/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status, note }),
      }),
    verifications: () =>
      apiRequest<{ verifications: unknown[] }>("/admin/verifications"),
    reviewVerification: (userId: string, decision: "APPROVED" | "REJECTED") =>
      apiRequest(`/admin/verifications/${userId}`, {
        method: "PATCH",
        body: JSON.stringify({ decision }),
      }),
    users: (q = "") =>
      apiRequest<{
        users: Array<{
          id: string;
          email: string | null;
          phone: string | null;
          status: string;
          role: string;
          riskScore: number;
          createdAt: string;
          profile: { displayName: string; city: string; area: string } | null;
          verification: {
            livenessStatus: string;
            phoneVerified: boolean;
            emailVerified: boolean;
          } | null;
          _count: { reportsReceived: number };
        }>;
      }>(q ? `/admin/users?q=${encodeURIComponent(q)}` : "/admin/users"),
    updateUserStatus: (
      id: string,
      status: "ACTIVE" | "RESTRICTED" | "SUSPENDED" | "BANNED",
      reason: string
    ) =>
      apiRequest(`/admin/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status, reason }),
      }),
    auditLogs: () => apiRequest<{ logs: unknown[] }>("/admin/audit-logs"),
  },
};
