"use client";

import { AlertTriangle } from "lucide-react";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[70dvh] flex-col items-center justify-center px-6 text-center">
      <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#F4DFF0] text-[#D978C7]">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h2 className="text-lg font-bold text-[#301B35]">Something went wrong</h2>
      <p className="mt-1 max-w-xs text-xs text-[#8A7C8D]">
        Please try reloading this screen. Your connections and chats remain safe.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 rounded-full bg-[#D978C7] px-5 py-2.5 text-xs font-semibold text-white"
      >
        Try Again
      </button>
    </div>
  );
}
