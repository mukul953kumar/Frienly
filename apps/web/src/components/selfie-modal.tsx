"use client";

import { useEffect, useRef, useState } from "react";
import {
  Camera,
  CheckCircle2,
  EyeOff,
  Lock,
  ShieldCheck,
  X,
} from "lucide-react";
import { friendzyApi } from "@/lib/api";
import { useAppState } from "@/lib/app-state";

export function LiveSelfieModal({
  open,
  onClose,
  onVerified,
}: {
  open: boolean;
  onClose: () => void;
  onVerified?: (gender: "Man" | "Woman") => void;
}) {
  const { refreshUser, showToast } = useAppState();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [consented, setConsented] = useState(false);
  const [checkedConsent, setCheckedConsent] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    gender: "Man" | "Woman";
    confidence: number;
  } | null>(null);

  useEffect(() => {
    if (!open) {
      setConsented(false);
      setCheckedConsent(false);
      setCameraReady(false);
      setCameraError(null);
      setError(null);
      setResult(null);
      return;
    }

    if (!consented) return;

    let cancelled = false;
    setCameraReady(false);
    setCameraError(null);
    setError(null);
    setResult(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError("Camera access is not supported in this browser.");
      return;
    }

    navigator.mediaDevices
      .getUserMedia({
        video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
        setCameraReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(
            "Camera permission denied. Allow camera access for live AI selfie verification."
          );
        }
      });

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, consented]);

  if (!open) return null;

  async function handleCapture() {
    const video = videoRef.current;
    if (!video || !cameraReady || analyzing) return;

    const width = video.videoWidth || 480;
    const height = video.videoHeight || 480;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

    setAnalyzing(true);
    setError(null);
    try {
      const res = await friendzyApi.verification.submitSelfie(dataUrl);
      setResult({
        gender: res.detectedGender,
        confidence: res.confidence,
      });
      await refreshUser(true);
      showToast(`AI verified: ${res.detectedGender}`);
      setTimeout(() => {
        onClose();
        onVerified?.(res.detectedGender);
      }, 900);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not verify selfie. Try brighter lighting."
      );
    } finally {
      setAnalyzing(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="selfie-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#301B35]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="pb-safe w-full max-w-sm rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4DFF0] px-3 py-1 text-xs font-bold text-[#301B35]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#36B982]" />
            AI Live Selfie Check
          </span>
          <button
            type="button"
            aria-label="Close live selfie"
            onClick={onClose}
            className="rounded-full bg-[#FBF5FA] p-2 text-[#301B35]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!consented ? (
          <div className="mt-4 space-y-3.5">
            <div>
              <h2 id="selfie-modal-title" className="text-lg font-bold text-[#301B35]">
                Privacy & Selfie Consent
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#6D5E70]">
                Before opening your camera, please review how your live selfie is handled:
              </p>
            </div>

            <div className="space-y-2.5 rounded-2xl border border-[#E8D7F0] bg-[#FBF5FA] p-3.5 text-xs text-[#301B35]">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#36B982]" />
                <p>
                  <span className="font-bold">Verification only:</span> AI checks that you are a real person and verifies your gender automatically.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-[#D978C7]" />
                <p>
                  <span className="font-bold">Never shown to anyone:</span> Your selfie is never displayed on your profile or shared with any user.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#301B35]" />
                <p>
                  <span className="font-bold">Zero photo storage:</span> The frame is discarded immediately after verification; matches only see your cartoon avatar.
                </p>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-2xl border border-[#E8D7F0] bg-white px-3.5 py-3 text-xs text-[#301B35]">
              <input
                type="checkbox"
                checked={checkedConsent}
                onChange={(e) => setCheckedConsent(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#D978C7]"
              />
              <span>
                I understand and give consent for a one-time live camera verification check.
              </span>
            </label>

            <div className="flex gap-2.5 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] flex-1 rounded-full border border-[#E8D7F0] py-2.5 text-xs font-semibold text-[#301B35]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!checkedConsent}
                onClick={() => setConsented(true)}
                className="min-h-[44px] flex-1 rounded-full bg-[#D978C7] py-2.5 text-xs font-semibold text-white disabled:opacity-45"
              >
                Agree & Open Camera
              </button>
            </div>
          </div>
        ) : (
          <>
            <h2 id="selfie-modal-title" className="mt-3 text-lg font-bold text-[#301B35]">
              Verify your face & gender
            </h2>
            <p className="mt-1 text-xs text-[#6D5E70]">
              Live camera only. AI verifies your gender privately without saving your photo.
            </p>

            <div className="relative mx-auto mt-4 aspect-square w-60 overflow-hidden rounded-full border-4 border-[#D978C7] bg-[#301B35]">
              {cameraError ? (
                <div className="flex h-full items-center justify-center p-5 text-center text-xs text-white">
                  {cameraError}
                </div>
              ) : (
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="h-full w-full -scale-x-100 object-cover"
                />
              )}

              {result && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#301B35]/75 text-white">
                  <CheckCircle2 className="h-10 w-10 text-[#36B982]" />
                  <p className="mt-2 text-sm font-bold">
                    Verified as {result.gender}
                  </p>
                  <p className="text-[11px] text-white/80">
                    {result.confidence}% AI confidence
                  </p>
                </div>
              )}
            </div>

            {error && (
              <div className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            <p className="mt-3 text-center text-[11px] text-[#6D5E70]">
              Privacy: Selfie is analyzed once and never stored or shown to anyone.
            </p>

            <button
              type="button"
              disabled={!cameraReady || analyzing || Boolean(result)}
              onClick={() => void handleCapture()}
              className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-[#D978C7] py-3 text-sm font-semibold text-white disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              {analyzing
                ? "AI verifying face & gender..."
                : result
                  ? "Verified!"
                  : "Capture Live Selfie"}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
