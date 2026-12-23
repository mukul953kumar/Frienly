export function playMatchChime() {
  if (typeof window === "undefined") return;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const playTone = (freq: number, delay: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.06, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        ctx.currentTime + delay + 0.18
      );
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.2);
    };
    playTone(587.33, 0);
    playTone(880, 0.11);
    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 500);
  } catch {
  }
}

export function flashTabNotice(label: string) {
  if (typeof document === "undefined" || !document.hidden) return;
  const orig = document.title;
  document.title = label;
  const restore = () => {
    if (!document.hidden) {
      document.title = orig;
      document.removeEventListener("visibilitychange", restore);
    }
  };
  document.addEventListener("visibilitychange", restore);
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermission | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function showBrowserNotification(input: {
  title: string;
  body: string;
  tag?: string;
  onClick?: () => void;
}) {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }
  try {
    const notice = new Notification(input.title, {
      body: input.body,
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: input.tag,
    });
    notice.onclick = () => {
      window.focus();
      input.onClick?.();
      notice.close();
    };
  } catch {
  }
}
