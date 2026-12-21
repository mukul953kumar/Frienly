"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye, EyeOff, ShieldCheck } from "lucide-react";
import { FrienlyLogo, InterestChip, ModeSwitcher } from "@/components/ui-primitives";
import { frienlyApi } from "@/lib/api";
import { useAppState } from "@/lib/app-state";
import { INTEREST_OPTIONS } from "@/lib/constants";

declare global {
  interface Window {
    PasswordCredential?: new (data: {
      id: string;
      password: string;
      name?: string;
    }) => Credential;
    google?: {
      accounts?: {
        id?: {
          initialize: (config: {
            client_id: string;
            callback: (res: { credential: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            options: { theme: string; size: string; shape: string; width: number }
          ) => void;
        };
      };
    };
  }
}

function calculateAge(dob: string) {
  const birth = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return age;
}

export default function AuthPage() {
  const router = useRouter();
  const { mode, setMode, refreshUser, showToast } = useAppState();
  const [authTab, setAuthTab] = useState<"login" | "register">("login");
  const [googleClientId] = useState(
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ""
  );
  const [googleIdToken, setGoogleIdToken] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [dob, setDob] = useState("2000-01-01");
  const [interestedIn, setInterestedIn] = useState("Auto");
  const [friendEnabled, setFriendEnabled] = useState(true);
  const [datingEnabled, setDatingEnabled] = useState(true);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([
    "music",
    "coffee",
  ]);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [emailOtpRequired, setEmailOtpRequired] = useState(true);
  const [otpCode, setOtpCode] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [registerVerificationToken, setRegisterVerificationToken] = useState<string | null>(null);
  const [resetVerificationToken, setResetVerificationToken] = useState<string | null>(null);
  const [forgotMode, setForgotMode] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function saveBrowserCredential(id: string, secret: string, name?: string) {
    if (typeof window === "undefined") return;
    try {
      const CredCtor = window.PasswordCredential;
      if (CredCtor && navigator.credentials?.store) {
        await navigator.credentials.store(
          new CredCtor({ id, password: secret, name: name || id })
        );
      }
    } catch {
    }
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      const tab = new URLSearchParams(window.location.search).get("tab");
      if (tab === "register") {
        setAuthTab("register");
      }
    }
    void frienlyApi.auth
      .config()
      .then((cfg) => setEmailOtpRequired(cfg.emailOtpRequired))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const timer = setTimeout(() => setOtpCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [otpCooldown]);

  useEffect(() => {
    if (!googleClientId) return;
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.onload = () => {
      const target = document.getElementById("google-signin-btn");
      if (!target || !window.google?.accounts?.id) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          setError(null);
          setSubmitting(true);
          try {
            const res = await frienlyApi.auth.google({
              idToken: response.credential,
            });
            if (res.needsOnboarding) {
              setGoogleIdToken(response.credential);
              setEmail(res.googleProfile.email);
              setDisplayName(res.googleProfile.name);
              setAuthTab("register");
              showToast("Complete 18+ age & preferences to finish Google sign-up");
            } else {
              await refreshUser();
              showToast("Signed in with Google");
              router.push("/");
            }
          } catch (err) {
            setError(err instanceof Error ? err.message : "Google sign-in failed");
          } finally {
            setSubmitting(false);
          }
        },
      });
      window.google.accounts.id.renderButton(target, {
        theme: "outline",
        size: "large",
        shape: "pill",
        width: 320,
      });
    };
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, [googleClientId, refreshUser, router, showToast]);

  async function handleSendOtp(purpose: "REGISTER" | "RESET_PASSWORD") {
    const trimmed = email.trim();
    if (!trimmed) {
      setError("Enter your email address first.");
      return;
    }
    setError(null);
    if (purpose === "REGISTER") {
      setRegisterVerificationToken(null);
    } else {
      setResetVerificationToken(null);
    }
    setSendingOtp(true);
    try {
      const res = await frienlyApi.auth.sendEmailOtp(trimmed, purpose);
      setOtpCooldown(res.cooldownSeconds || 60);
      showToast("Verification code sent to your email");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send code");
    } finally {
      setSendingOtp(false);
    }
  }

  async function handleVerifyOtp(purpose: "REGISTER" | "RESET_PASSWORD") {
    const trimmedEmail = email.trim();
    const trimmedCode = otpCode.trim();
    if (!trimmedEmail || trimmedCode.length !== 6) {
      setError("Enter your email and 6-digit verification code.");
      return;
    }
    setError(null);
    setVerifyingOtp(true);
    try {
      if (purpose === "REGISTER") {
        const res = await frienlyApi.auth.verifyRegisterOtp(
          trimmedEmail,
          trimmedCode
        );
        setRegisterVerificationToken(res.verificationToken);
      } else {
        const res = await frienlyApi.auth.verifyResetOtp(
          trimmedEmail,
          trimmedCode
        );
        setResetVerificationToken(res.verificationToken);
      }
      showToast("Email verified");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification failed");
    } finally {
      setVerifyingOtp(false);
    }
  }

  async function handleResetPassword(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const nextEmail = String(fd.get("email") ?? email).trim();
    const nextPass = String(fd.get("password") ?? password);
    setSubmitting(true);
    try {
      await frienlyApi.auth.resetPassword({
        email: nextEmail,
        ...(resetVerificationToken
          ? { verificationToken: resetVerificationToken }
          : { otpCode: otpCode.trim() }),
        newPassword: nextPass,
      });
      await saveBrowserCredential(nextEmail, nextPass);
      setOtpCode("");
      setResetVerificationToken(null);
      setPassword(nextPass);
      setEmail(nextEmail);
      setShowPassword(false);
      setForgotMode(false);
      showToast("Password updated. Tap Sign In to continue.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reset password");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const targetEmail = String(fd.get("email") ?? email).trim();
    const targetPass = String(fd.get("password") ?? password);
    setSubmitting(true);
    try {
      const res = await frienlyApi.auth.login(targetEmail, targetPass);
      await saveBrowserCredential(
        targetEmail,
        targetPass,
        res.user.profile?.displayName ?? targetEmail
      );
      await refreshUser();
      showToast("Welcome back");
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const age = calculateAge(dob);
    if (Number.isNaN(age) || age < 18) {
      setError("You must be 18 or older to join Frienly.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the Terms of Service and Privacy Policy.");
      return;
    }
    if (!friendEnabled && !datingEnabled) {
      setError("Enable at least Friend Mode or Dating Mode.");
      return;
    }

    setSubmitting(true);
    try {
      if (googleIdToken) {
        const res = await frienlyApi.auth.google({
          idToken: googleIdToken,
          dob,
          displayName,
          ...(interestedIn !== "Auto" ? { interestedIn: [interestedIn] } : {}),
          friendEnabled,
          datingEnabled,
          acceptTerms: true,
        });
        if (res.needsOnboarding) {
          setError("Please fill all required fields.");
          return;
        }
      } else {
        const trimmedEmail = email.trim();
        await frienlyApi.auth.register({
          email: trimmedEmail,
          password,
          dob,
          displayName: displayName.trim(),
          ...(interestedIn !== "Auto" ? { interestedIn: [interestedIn] } : {}),
          friendEnabled,
          datingEnabled,
          acceptTerms: true,
          ...(registerVerificationToken
            ? { verificationToken: registerVerificationToken }
            : otpCode.trim()
              ? { otpCode: otpCode.trim() }
              : {}),
        });
        await saveBrowserCredential(trimmedEmail, password, displayName.trim());
      }

      const chosen = INTEREST_OPTIONS.filter((i) =>
        selectedInterests.includes(i.slug)
      );
      if (chosen.length > 0) {
        try {
          await frienlyApi.profiles.updateInterests(chosen);
        } catch {
        }
      }

      await refreshUser();
      showToast("Account created");
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-md flex-col justify-between px-4 py-6 sm:px-5 sm:py-8">
      <div>
        <div className="flex items-center justify-between">
          <Link href="/" aria-label="View Frienly app tour">
            <FrienlyLogo size="lg" />
          </Link>
          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="rounded-full border border-[#E8D7F0] bg-white px-3 py-1 text-[11px] font-semibold text-[#301B35] hover:border-[#D978C7]"
            >
              App Tour
            </Link>
            <span className="rounded-full bg-[#F4DFF0] px-3 py-1 text-xs font-semibold text-[#D978C7]">
              18+ Verified
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {["AI Selfie Verified", "Cartoon Avatars", "Zero Paywalls"].map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-[#E8D7F0] bg-white px-2.5 py-0.5 text-[10px] font-semibold text-[#6D5E70]"
            >
              {tag}
            </span>
          ))}
        </div>

        <div className="mt-4 rounded-[28px] border border-[#E8D7F0] bg-white p-4 shadow-[0_14px_34px_-18px_rgba(217,120,199,0.45)] sm:p-5">
          <div className="grid grid-cols-2 rounded-full bg-[#F4DFF0] p-1">
          <button
            type="button"
            onClick={() => {
              setAuthTab("login");
              setGoogleIdToken(null);
              setForgotMode(false);
              setShowPassword(false);
              setOtpCode("");
              setRegisterVerificationToken(null);
              setResetVerificationToken(null);
              setError(null);
            }}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              authTab === "login"
                ? "bg-white text-[#301B35] shadow-xs"
                : "text-[#8A7C8D]"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab("register");
              setForgotMode(false);
              setShowPassword(false);
              setOtpCode("");
              setRegisterVerificationToken(null);
              setResetVerificationToken(null);
              setError(null);
            }}
            className={`rounded-full py-2 text-xs font-semibold transition ${
              authTab === "register"
                ? "bg-white text-[#301B35] shadow-xs"
                : "text-[#8A7C8D]"
            }`}
          >
            Create Account
          </button>
        </div>

        {googleClientId && !googleIdToken && (
          <div className="mt-4 flex flex-col items-center">
            <div id="google-signin-btn" />
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
            {error}
          </div>
        )}

        {authTab === "login" ? (
          forgotMode ? (
            <form
              key="reset-form"
              method="post"
              autoComplete="on"
              onSubmit={handleResetPassword}
              className="mt-5 space-y-4"
            >
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="reset-email" className="text-xs font-semibold text-[#301B35]">
                    Email
                  </label>
                  {resetVerificationToken && (
                    <button
                      type="button"
                      onClick={() => {
                        setResetVerificationToken(null);
                        setOtpCode("");
                        setOtpCooldown(0);
                      }}
                      className="text-[11px] font-semibold text-[#D978C7]"
                    >
                      Change email
                    </button>
                  )}
                </div>
                <div className="mt-1 flex gap-2">
                  <input
                    id="reset-email"
                    name="email"
                    type="email"
                    autoComplete="username"
                    required
                    readOnly={Boolean(resetVerificationToken)}
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setResetVerificationToken(null);
                    }}
                    placeholder="you@example.com"
                    className="min-w-0 flex-1 rounded-2xl border border-[#E8D7F0] bg-white px-4 py-3 text-sm text-[#301B35] outline-none read-only:bg-[#FBF5FA] focus:border-[#D978C7]"
                  />
                  {!resetVerificationToken && (
                    <button
                      type="button"
                      disabled={sendingOtp || otpCooldown > 0 || !email.trim()}
                      onClick={() => void handleSendOtp("RESET_PASSWORD")}
                      className="shrink-0 rounded-2xl border border-[#D978C7] bg-[#FBF5FA] px-3.5 text-xs font-semibold text-[#301B35] disabled:opacity-50"
                    >
                      {sendingOtp
                        ? "Sending..."
                        : otpCooldown > 0
                          ? `${otpCooldown}s`
                          : "Send Code"}
                    </button>
                  )}
                  {resetVerificationToken && (
                    <span className="inline-flex shrink-0 items-center rounded-2xl bg-[#36B982]/15 px-3.5 text-xs font-semibold text-[#36B982]">
                      Verified ✓
                    </span>
                  )}
                </div>
              </div>

              {!resetVerificationToken && (
                <div>
                  <label htmlFor="reset-otp" className="text-xs font-semibold text-[#301B35]">
                    6-Digit Code
                  </label>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="reset-otp"
                      type="text"
                      inputMode="numeric"
                      pattern="\d{6}"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      className="min-w-0 flex-1 rounded-2xl border border-[#E8D7F0] bg-white px-4 py-3 text-sm tracking-widest text-[#301B35] outline-none focus:border-[#D978C7]"
                    />
                    <button
                      type="button"
                      disabled={verifyingOtp || otpCode.trim().length !== 6 || !email.trim()}
                      onClick={() => void handleVerifyOtp("RESET_PASSWORD")}
                      className="shrink-0 rounded-2xl bg-[#301B35] px-4 text-xs font-semibold text-white disabled:opacity-40"
                    >
                      {verifyingOtp ? "Verifying..." : "Verify"}
                    </button>
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="reset-pass" className="text-xs font-semibold text-[#301B35]">
                  New Password (min 8 characters)
                </label>
                <div className="relative mt-1">
                  <input
                    id="reset-pass"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-[#E8D7F0] bg-white py-3 pr-11 pl-4 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute inset-y-0 right-3 flex items-center text-[#8A7C8D] hover:text-[#301B35]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#D978C7] py-3.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submitting ? "Updating..." : "Reset Password"}
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setForgotMode(false);
                  setOtpCode("");
                  setResetVerificationToken(null);
                  setError(null);
                }}
                className="w-full text-center text-xs font-semibold text-[#8A7C8D]"
              >
                Back to Sign In
              </button>
            </form>
          ) : (
            <form
              key="login-form"
              method="post"
              autoComplete="on"
              onSubmit={handleLogin}
              className="mt-5 space-y-4"
            >
              <div>
                <label htmlFor="login-email" className="text-xs font-semibold text-[#301B35]">
                  Email
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-white px-4 py-3 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="login-pass" className="text-xs font-semibold text-[#301B35]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotMode(true);
                      setPassword("");
                      setShowPassword(false);
                      setOtpCode("");
                      setError(null);
                    }}
                    className="text-[11px] font-semibold text-[#D978C7]"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1">
                  <input
                    id="login-pass"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full rounded-2xl border border-[#E8D7F0] bg-white py-3 pr-11 pl-4 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute inset-y-0 right-3 flex items-center text-[#8A7C8D] hover:text-[#301B35]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-[#D978C7] py-3.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {submitting ? "Signing in..." : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )
        ) : (
          <form
            key="register-form"
            method="post"
            autoComplete="on"
            onSubmit={handleRegister}
            className="mt-5 space-y-3.5"
          >
            <div>
              <label htmlFor="reg-name" className="text-xs font-semibold text-[#301B35]">
                Display Name
              </label>
              <input
                id="reg-name"
                name="name"
                type="text"
                autoComplete="name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Your first name"
                className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-white px-4 py-2.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
              />
            </div>

            {!googleIdToken && (
              <>
                <div>
                  <div className="flex items-center justify-between">
                    <label htmlFor="reg-email" className="text-xs font-semibold text-[#301B35]">
                      Email
                    </label>
                    {registerVerificationToken && (
                      <button
                        type="button"
                        onClick={() => {
                          setRegisterVerificationToken(null);
                          setOtpCode("");
                          setOtpCooldown(0);
                        }}
                        className="text-[11px] font-semibold text-[#D978C7]"
                      >
                        Change email
                      </button>
                    )}
                  </div>
                  <div className="mt-1 flex gap-2">
                    <input
                      id="reg-email"
                      name="email"
                      type="email"
                      autoComplete="username"
                      required
                      readOnly={Boolean(registerVerificationToken)}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setRegisterVerificationToken(null);
                      }}
                      placeholder="you@example.com"
                      className="min-w-0 flex-1 rounded-2xl border border-[#E8D7F0] bg-white px-4 py-2.5 text-sm text-[#301B35] outline-none read-only:bg-[#FBF5FA] focus:border-[#D978C7]"
                    />
                    {emailOtpRequired && !registerVerificationToken && (
                      <button
                        type="button"
                        disabled={sendingOtp || otpCooldown > 0 || !email.trim()}
                        onClick={() => void handleSendOtp("REGISTER")}
                        className="shrink-0 rounded-2xl border border-[#D978C7] bg-[#FBF5FA] px-3.5 text-xs font-semibold text-[#301B35] disabled:opacity-50"
                      >
                        {sendingOtp
                          ? "Sending..."
                          : otpCooldown > 0
                            ? `${otpCooldown}s`
                            : "Send Code"}
                      </button>
                    )}
                    {registerVerificationToken && (
                      <span className="inline-flex shrink-0 items-center rounded-2xl bg-[#36B982]/15 px-3.5 text-xs font-semibold text-[#36B982]">
                        Verified ✓
                      </span>
                    )}
                  </div>
                </div>
                {emailOtpRequired && !registerVerificationToken && (
                  <div>
                    <label htmlFor="reg-otp" className="text-xs font-semibold text-[#301B35]">
                      Email Verification Code (6 digits)
                    </label>
                    <div className="mt-1 flex gap-2">
                      <input
                        id="reg-otp"
                        type="text"
                        inputMode="numeric"
                        pattern="\d{6}"
                        maxLength={6}
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, ""))}
                        placeholder="6-digit code"
                        className="min-w-0 flex-1 rounded-2xl border border-[#E8D7F0] bg-white px-4 py-2.5 text-sm tracking-widest text-[#301B35] outline-none focus:border-[#D978C7]"
                      />
                      <button
                        type="button"
                        disabled={verifyingOtp || otpCode.trim().length !== 6 || !email.trim()}
                        onClick={() => void handleVerifyOtp("REGISTER")}
                        className="shrink-0 rounded-2xl bg-[#301B35] px-4 text-xs font-semibold text-white disabled:opacity-40"
                      >
                        {verifyingOtp ? "Verifying..." : "Verify"}
                      </button>
                    </div>
                  </div>
                )}
                <div>
                  <label htmlFor="reg-pass" className="text-xs font-semibold text-[#301B35]">
                    Password (min 8 characters)
                  </label>
                  <div className="relative mt-1">
                    <input
                      id="reg-pass"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full rounded-2xl border border-[#E8D7F0] bg-white py-2.5 pr-11 pl-4 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute inset-y-0 right-3 flex items-center text-[#8A7C8D] hover:text-[#301B35]"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="reg-dob" className="text-xs font-semibold text-[#301B35]">
                Date of Birth (18+ required)
              </label>
              <input
                id="reg-dob"
                type="date"
                required
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-white px-4 py-2.5 text-sm text-[#301B35] outline-none focus:border-[#D978C7]"
              />
            </div>

            <div>
              <label htmlFor="interested" className="text-xs font-semibold text-[#301B35]">
                Dating Interested In
              </label>
              <select
                id="interested"
                value={interestedIn}
                onChange={(e) => setInterestedIn(e.target.value)}
                className="mt-1 w-full rounded-2xl border border-[#E8D7F0] bg-white px-3 py-2.5 text-sm text-[#301B35]"
              >
                <option value="Auto">Opposite Gender (Auto after Selfie)</option>
                <option value="Women">Women</option>
                <option value="Men">Men</option>
                <option value="Everyone">Everyone</option>
              </select>
              <p className="mt-1.5 text-[11px] text-[#8A7C8D]">
                Your gender will be verified automatically via AI live selfie before Smart Match.
              </p>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#301B35]">
                Active Modes
              </p>
              <ModeSwitcher
                mode={mode}
                onChange={(next) => {
                  setMode(next);
                  if (next === "friend") setFriendEnabled(true);
                  if (next === "dating") setDatingEnabled(true);
                }}
              />
              <div className="mt-2 flex gap-4 text-xs text-[#301B35]">
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={friendEnabled}
                    onChange={(e) => setFriendEnabled(e.target.checked)}
                    className="accent-[#D978C7]"
                  />
                  Friend Mode
                </label>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={datingEnabled}
                    onChange={(e) => setDatingEnabled(e.target.checked)}
                    className="accent-[#D978C7]"
                  />
                  Dating Mode
                </label>
              </div>
            </div>

            <div>
              <p className="mb-1.5 text-xs font-semibold text-[#301B35]">
                Interests
              </p>
              <div className="flex flex-wrap gap-1.5">
                {INTEREST_OPTIONS.map((item) => (
                  <InterestChip
                    key={item.slug}
                    label={item.label}
                    emoji={item.emoji}
                    active={selectedInterests.includes(item.slug)}
                    onClick={() =>
                      setSelectedInterests((prev) =>
                        prev.includes(item.slug)
                          ? prev.filter((s) => s !== item.slug)
                          : [...prev, item.slug]
                      )
                    }
                  />
                ))}
              </div>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-[#8A7C8D]">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => setAcceptedTerms(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-[#D978C7]"
              />
              <span>
                I confirm I am 18+ and accept the Terms of Service and{" "}
                <Link
                  href="/privacy"
                  className="font-semibold text-[#D978C7] underline"
                >
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#E083CE] to-[#C85FB5] py-3.5 text-sm font-semibold text-white shadow-[0_8px_22px_-6px_rgba(217,120,199,0.65)] disabled:opacity-50"
            >
              {submitting ? "Creating account..." : "Create Account"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}
        </div>
      </div>

      <p className="mt-8 flex items-center justify-center gap-1.5 text-xs text-[#8A7C8D]">
        <ShieldCheck className="h-4 w-4 text-[#36B982]" />
        18+ safety checks & privacy-first discovery
      </p>
    </div>
  );
}
