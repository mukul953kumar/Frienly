"use client";

import { useEffect, useState } from "react";
import { Download, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isStandaloneMode() {
  if (typeof window === "undefined") return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    nav.standalone === true
  );
}

function isIosSafari() {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIos && isSafari;
}

export function InstallAppButton({
  className = "",
  variant = "sidebar",
}: {
  className?: string;
  variant?: "sidebar" | "compact";
}) {
  const [deferredPrompt, setDeferredPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [iosDevice, setIosDevice] = useState(false);
  const [installed, setInstalled] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (isStandaloneMode()) {
      setInstalled(true);
      return;
    }
    setInstalled(false);
    setIosDevice(isIosSafari());

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
      setShowIosGuide(false);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (installed || (!deferredPrompt && !iosDevice)) return null;

  async function handleInstall() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    if (iosDevice) {
      setShowIosGuide(true);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstall()}
        className={
          className ||
          (variant === "compact"
            ? "inline-flex items-center gap-1 rounded-full border border-[#D978C7]/40 bg-[#F4DFF0]/60 px-2.5 py-1.5 text-[11px] font-semibold text-[#301B35] transition hover:border-[#D978C7]"
            : "flex w-full items-center gap-2 rounded-2xl border border-[#D978C7]/40 bg-[#F4DFF0]/50 px-3.5 py-2.5 text-xs font-semibold text-[#301B35] transition hover:border-[#D978C7]")
        }
      >
        <Download className="h-3.5 w-3.5 text-[#D978C7]" />
        <span>{variant === "compact" ? "Install" : "Install Frienly App"}</span>
      </button>

      {showIosGuide && (
        <div
          role="dialog"
          aria-label="Install Frienly on iPhone"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#301B35]/60 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#301B35]">
                Install Frienly on iPhone
              </h3>
              <button
                type="button"
                aria-label="Close install guide"
                onClick={() => setShowIosGuide(false)}
                className="rounded-full p-1 text-[#8A7C8D] hover:bg-[#FBF5FA]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#6D5E70]">
              Add Frienly to your home screen for the full app experience and lock-screen push notifications:
            </p>
            <ol className="mt-3 space-y-2 rounded-2xl bg-[#FBF5FA] p-3 text-xs text-[#301B35]">
              <li className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D978C7] text-[10px] font-bold text-white">
                  1
                </span>
                <span>
                  Tap the <Share className="inline h-3.5 w-3.5 text-[#D978C7]" />{" "}
                  <strong>Share</strong> button in Safari.
                </span>
              </li>
              <li className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#D978C7] text-[10px] font-bold text-white">
                  2
                </span>
                <span>
                  Select <strong>Add to Home Screen</strong> and tap <strong>Add</strong>.
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="mt-4 w-full rounded-full bg-[#D978C7] py-2.5 text-xs font-semibold text-white"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
