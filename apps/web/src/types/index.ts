export type AppMode = "friend" | "dating";

export interface InterestTag {
  id: string;
  slug: string;
  label: string;
  emoji: string;
}

export interface AuthUser {
  id: string;
  email: string | null;
  phone: string | null;
  dob?: string;
  avatarId?: string | null;
  role: "USER" | "SUPPORT_AGENT" | "MODERATOR" | "SUPER_ADMIN";
  status: string;
  isAdultVerified: boolean;
  profile: {
    id: string;
    displayName: string;
    nameEditedAt?: string | null;
    dobEditedAt?: string | null;
    gender: string;
    bio: string;
    city: string;
    area: string;
    relationshipIntention: string;
    friendshipIntention: string;
    isPaused: boolean;
    isHidden: boolean;
  } | null;
  modes: {
    friendEnabled: boolean;
    datingEnabled: boolean;
  } | null;
  preferences: {
    friendInterestedIn: string[];
    datingInterestedIn: string[];
    ageMin: number;
    ageMax: number;
    maxDistanceKm: number;
  } | null;
  photos?: Array<{ id: string; url: string; position: number }>;
  interests?: Array<{ interest: InterestTag }>;
  verification: {
    emailVerified: boolean;
    phoneVerified: boolean;
    livenessStatus: "NONE" | "PENDING" | "APPROVED" | "REJECTED";
  } | null;
}

export interface DiscoveryCandidate {
  id: string;
  displayName: string;
  age: number;
  gender: string;
  bio: string;
  city: string;
  area: string;
  distanceKm: number | null;
  verified: boolean;
  avatarId?: string | null;
  photos: string[];
  interests: InterestTag[];
  sharedInterests: string[];
  reasons: string[];
  compatibilityScore?: number;
  incomingRequestId?: string | null;
  activityLabel?: string;
  isOnline?: boolean;
}

export interface ConnectionPeer {
  id: string;
  age: number;
  profile: {
    displayName: string;
    city: string;
    area: string;
    bio?: string;
  } | null;
  avatarId?: string | null;
  photos: Array<{ url: string }>;
  interests: InterestTag[];
  verified: boolean;
}

export interface MatchConnection {
  connectionId: string;
  conversationId: string | null;
  mode: AppMode;
  user: ConnectionPeer;
  createdAt: string;
}

export interface IncomingFriendRequest {
  id: string;
  sender: {
    id: string;
    profile: { displayName: string; area: string; city: string } | null;
    avatarId?: string | null;
    photos: Array<{ url: string }>;
  };
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  body: string;
  imageUrl: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface ChatConnectionState {
  status: "CONNECTED" | "REQUEST_SENT" | "REQUEST_RECEIVED" | "NONE";
  requestId?: string;
}

export interface ChatConversation {
  id: string;
  mode: "FRIEND" | "DATING";
  isConnected?: boolean;
  sharedInterests?: string[];
  peer: {
    id: string;
    profile: { displayName: string; area: string } | null;
    avatarId?: string | null;
    photos: Array<{ url: string }>;
    verification: { livenessStatus: string; phoneVerified: boolean } | null;
  };
  lastMessage: ChatMessage | null;
  unreadCount: number;
}

export interface DiscoveryFilters {
  ageMin: number;
  ageMax: number;
  maxDistanceKm: number;
  verifiedOnly: boolean;
  interestedIn?: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  url?: string;
  readAt: string | null;
  createdAt: string;
}
