import { frienlyApi } from "@/lib/api";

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

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = window.atob(base64);
  const output = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) {
    output[i] = raw.charCodeAt(i);
  }
  return output;
}

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (
    typeof window === "undefined" ||
    !("serviceWorker" in navigator) ||
    !("PushManager" in window)
  ) {
    return Promise.resolve(null);
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((reg) => reg)
      .catch(() => null);
  }
  return swRegistrationPromise;
}

export async function subscribeToWebPush(): Promise<boolean> {
  if (getNotificationPermission() !== "granted") return false;
  try {
    const reg = await registerPushServiceWorker();
    if (!reg) return false;
    const config = await frienlyApi.notifications.pushConfig();
    if (!config.enabled || !config.publicKey) return false;

    const readyReg = await navigator.serviceWorker.ready;
    let subscription = await readyReg.pushManager.getSubscription();
    if (!subscription) {
      subscription = await readyReg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(config.publicKey),
      });
    }

    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return false;
    }

    await frienlyApi.notifications.subscribePush({
      endpoint: json.endpoint,
      keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
    });
    return true;
  } catch {
    return false;
  }
}

export async function unsubscribeFromWebPush(): Promise<void> {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration("/sw.js");
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    await frienlyApi.notifications.unsubscribePush(sub.endpoint).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  } catch {
  }
}

export function showBrowserNotification(input: {
  title: string;
  body: string;
  tag?: string;
  url?: string;
  onClick?: () => void;
}) {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return;
  }

  if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
    void navigator.serviceWorker.ready
      .then((reg) =>
        reg.showNotification(input.title, {
          body: input.body,
          icon: "/icon.svg",
          badge: "/icon.svg",
          tag: input.tag,
          data: { url: input.url ?? "/" },
        })
      )
      .catch(() => {});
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
