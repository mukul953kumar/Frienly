"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, RefreshCw, Search, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { TopHeader } from "@/components/navigation";
import { EmptyState } from "@/components/ui-primitives";
import { friendzyApi } from "@/lib/api";

interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  friendModeUsers: number;
  datingModeUsers: number;
  pendingVerifications: number;
  approvedVerifications: number;
  openReports: number;
  suspendedUsers: number;
  bannedUsers: number;
}

interface AdminReport {
  id: string;
  reason: string;
  details: string;
  targetUser: { id: string; profile?: { displayName: string } | null };
  reporter: { id: string; profile?: { displayName: string } | null };
}

interface AdminVerification {
  userId: string;
  selfieEvidenceUrl: string | null;
  user: { profile?: { displayName: string; city: string } | null };
}

interface AdminAuditLog {
  id: string;
  action: string;
  targetId: string | null;
  createdAt: string;
  actor: { role: string; profile?: { displayName: string } | null };
}

interface AdminUserRow {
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
}

export default function AdminPage() {
  const [tab, setTab] = useState<"reports" | "verifications" | "users" | "audit">(
    "reports"
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [verifications, setVerifications] = useState<AdminVerification[]>([]);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [userQuery, setUserQuery] = useState("");
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);

  const loadDashboard = useCallback(async (search = userQuery) => {
    setLoading(true);
    setError(null);
    try {
      const [s, r, v, u, l] = await Promise.all([
        friendzyApi.admin.stats(),
        friendzyApi.admin.reports(),
        friendzyApi.admin.verifications(),
        friendzyApi.admin.users(search),
        friendzyApi.admin.auditLogs(),
      ]);
      setStats(s.stats);
      setReports(r.reports as AdminReport[]);
      setVerifications(v.verifications as AdminVerification[]);
      setUsers(u.users);
      setLogs(l.logs as AdminAuditLog[]);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Connect backend API and sign in as Moderator/Super Admin."
      );
    } finally {
      setLoading(false);
    }
  }, [userQuery]);

  useEffect(() => {
    void loadDashboard("");
  }, [loadDashboard]);

  return (
    <div className="space-y-5 pb-8">
      <TopHeader
        title="Admin & Moderation"
        showBrand={false}
        rightSlot={
          <button
            type="button"
            onClick={() => void loadDashboard()}
            aria-label="Refresh dashboard"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[#E8D7F0] bg-white text-[#301B35]"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        }
      />

      <div className="space-y-5 px-4 md:px-6">
        {error && (
          <div className="rounded-3xl border border-[#E8D7F0] bg-white p-4 text-xs text-[#8A7C8D]">
            <p className="font-bold text-[#301B35]">Admin API unavailable</p>
            <p className="mt-1">
              {error} — Make sure <code className="text-[#301B35]">apps/api</code> is
              running and you are signed in with a Moderator or Super Admin role.
            </p>
          </div>
        )}

        {stats && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Active Users" value={stats.activeUsers} />
            <StatCard label="Friend / Dating" value={`${stats.friendModeUsers} / ${stats.datingModeUsers}`} />
            <StatCard label="Pending Selfies" value={stats.pendingVerifications} />
            <StatCard label="Open Reports" value={stats.openReports} highlight />
          </section>
        )}

        <div className="flex gap-2 rounded-full bg-[#F4DFF0] p-1">
          {(["reports", "verifications", "users", "audit"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 rounded-full py-2 text-xs font-semibold capitalize transition ${
                tab === t
                  ? "bg-white text-[#301B35] shadow-xs"
                  : "text-[#8A7C8D]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "reports" && (
          <section className="space-y-3">
            {reports.length === 0 ? (
              <EmptyState
                title="No open reports"
                description="All user safety reports have been reviewed."
              />
            ) : (
              reports.map((report) => (
                <div
                  key={report.id}
                  className="space-y-3 rounded-3xl border border-[#E8D7F0] bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="flex items-center gap-1.5 text-sm font-bold text-[#301B35]">
                        <ShieldAlert className="h-4 w-4 text-rose-500" />
                        {report.targetUser.profile?.displayName ?? report.targetUser.id}
                      </p>
                      <p className="text-xs text-[#8A7C8D]">
                        Reported by {report.reporter.profile?.displayName ?? "User"} •{" "}
                        {report.reason}
                      </p>
                    </div>
                  </div>
                  {report.details && (
                    <p className="rounded-2xl bg-[#FBF5FA] p-3 text-xs text-[#301B35]">
                      {report.details}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        await friendzyApi.admin.reviewReport(report.id, "DISMISSED");
                        void loadDashboard();
                      }}
                      className="rounded-full border border-[#E8D7F0] px-3.5 py-1.5 text-xs font-semibold text-[#301B35]"
                    >
                      Dismiss
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await friendzyApi.admin.reviewReport(report.id, "REVIEWED");
                        await friendzyApi.admin.updateUserStatus(
                          report.targetUser.id,
                          "SUSPENDED",
                          report.reason
                        );
                        void loadDashboard();
                      }}
                      className="rounded-full bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white"
                    >
                      Suspend User
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {tab === "verifications" && (
          <section className="space-y-3">
            {verifications.length === 0 ? (
              <EmptyState
                title="Verification queue clear"
                description="No pending live selfie submissions right now."
              />
            ) : (
              verifications.map((item) => (
                <div
                  key={item.userId}
                  className="flex items-center justify-between gap-3 rounded-3xl border border-[#E8D7F0] bg-white p-4"
                >
                  <div>
                    <p className="flex items-center gap-1.5 text-sm font-bold text-[#301B35]">
                      <ShieldCheck className="h-4 w-4 text-[#36B982]" />
                      {item.user.profile?.displayName ?? item.userId}
                    </p>
                    <p className="text-xs text-[#8A7C8D]">
                      {item.user.profile?.city || "Location hidden"}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      aria-label="Reject verification"
                      onClick={async () => {
                        await friendzyApi.admin.reviewVerification(
                          item.userId,
                          "REJECTED"
                        );
                        void loadDashboard();
                      }}
                      className="rounded-full border border-rose-200 p-2 text-rose-600"
                    >
                      <X className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Approve verification"
                      onClick={async () => {
                        await friendzyApi.admin.reviewVerification(
                          item.userId,
                          "APPROVED"
                        );
                        void loadDashboard();
                      }}
                      className="rounded-full bg-[#36B982] p-2 text-white"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {tab === "users" && (
          <section className="space-y-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadDashboard(userQuery);
              }}
              className="flex gap-2"
            >
              <div className="relative flex-1">
                <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#8A7C8D]" />
                <input
                  type="text"
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  placeholder="Search display name or email..."
                  className="w-full rounded-full border border-[#E8D7F0] bg-white py-2.5 pr-4 pl-10 text-xs text-[#301B35] outline-none focus:border-[#D978C7]"
                />
              </div>
              <button
                type="submit"
                className="rounded-full bg-[#D978C7] px-4 py-2 text-xs font-semibold text-white"
              >
                Search
              </button>
            </form>
            {users.length === 0 ? (
              <EmptyState
                title="No users found"
                description="Try another search query."
              />
            ) : (
              users.map((u) => (
                <div
                  key={u.id}
                  className="space-y-2.5 rounded-3xl border border-[#E8D7F0] bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-[#301B35]">
                        {u.profile?.displayName ?? "Unnamed"}{" "}
                        <span className="text-[11px] font-normal text-[#8A7C8D]">
                          ({u.role})
                        </span>
                      </p>
                      <p className="text-xs text-[#8A7C8D]">
                        {u.email || u.phone || u.id} • Reports:{" "}
                        {u._count.reportsReceived}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          u.riskScore >= 50
                            ? "bg-rose-100 text-rose-700"
                            : "bg-[#FBF5FA] text-[#301B35]"
                        }`}
                      >
                        Risk {u.riskScore}
                      </span>
                      <span className="rounded-full bg-[#F4DFF0] px-2.5 py-0.5 text-[10px] font-bold text-[#301B35]">
                        {u.status}
                      </span>
                    </div>
                  </div>
                  {u.role === "USER" && (
                    <div className="flex flex-wrap gap-2">
                      {u.status !== "ACTIVE" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await friendzyApi.admin.updateUserStatus(
                              u.id,
                              "ACTIVE",
                              "Restored by moderator"
                            );
                            void loadDashboard(userQuery);
                          }}
                          className="rounded-full bg-[#36B982] px-3 py-1 text-[11px] font-semibold text-white"
                        >
                          Restore Active
                        </button>
                      )}
                      {u.status !== "SUSPENDED" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await friendzyApi.admin.updateUserStatus(
                              u.id,
                              "SUSPENDED",
                              "Suspended via admin console"
                            );
                            void loadDashboard(userQuery);
                          }}
                          className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[11px] font-semibold text-amber-700"
                        >
                          Suspend
                        </button>
                      )}
                      {u.status !== "BANNED" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await friendzyApi.admin.updateUserStatus(
                              u.id,
                              "BANNED",
                              "Banned via admin console"
                            );
                            void loadDashboard(userQuery);
                          }}
                          className="rounded-full bg-rose-600 px-3 py-1 text-[11px] font-semibold text-white"
                        >
                          Ban
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}
          </section>
        )}

        {tab === "audit" && (
          <section className="space-y-2.5">
            {logs.length === 0 ? (
              <EmptyState
                title="No audit events yet"
                description="Moderation and status changes are logged here."
              />
            ) : (
              logs.map((log) => (
                <div
                  key={log.id}
                  className="rounded-2xl border border-[#E8D7F0] bg-white px-4 py-3 text-xs"
                >
                  <p className="font-bold text-[#301B35]">{log.action}</p>
                  <p className="text-[#8A7C8D]">
                    By {log.actor.profile?.displayName ?? log.actor.role} •{" "}
                    {new Date(log.createdAt).toLocaleString()}
                  </p>
                </div>
              ))
            )}
          </section>
        )}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  highlight = false,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-3xl border border-[#E8D7F0] bg-white p-4">
      <p className="text-[11px] font-semibold text-[#8A7C8D]">{label}</p>
      <p
        className={`mt-1 text-xl font-extrabold ${
          highlight ? "text-[#D978C7]" : "text-[#301B35]"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
