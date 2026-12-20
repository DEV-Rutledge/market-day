import { useSyncExternalStore } from "react";

/** Chrome/Edge/Samsung's install event. Not in the DOM typings. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type Platform = "ios" | "android" | "desktop";

interface State {
  deferred: BeforeInstallPromptEvent | null;
  installed: boolean;
}

let state: State = { deferred: null, installed: false };
const listeners = new Set<() => void>();
const set = (next: Partial<State>) => {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
};

/** Call once at startup, before React renders, so the early install event isn't missed. */
export function listenForInstall(): void {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    set({ deferred: e as BeforeInstallPromptEvent });
  });
  window.addEventListener("appinstalled", () => set({ deferred: null, installed: true }));
}

export function detectPlatform(ua: string, platform: string, touchPoints: number): Platform {
  if (/iPhone|iPad|iPod/.test(ua) || (platform === "MacIntel" && touchPoints > 1)) return "ios";
  if (/Android/.test(ua)) return "android";
  return "desktop";
}

/** True for Safari on iOS; false for Chrome (CriOS), Firefox (FxiOS), Edge (EdgiOS) and in-app browsers. */
export function isIosSafari(ua: string): boolean {
  return /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA|FBAN|FBAV|Instagram/.test(ua);
}

export function isStandalone(): boolean {
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useInstall() {
  const s = useSyncExternalStore(subscribe, () => state);
  const platform = detectPlatform(
    navigator.userAgent,
    navigator.platform,
    navigator.maxTouchPoints,
  );
  return {
    platform,
    iosSafari: platform === "ios" && isIosSafari(navigator.userAgent),
    installed: s.installed || isStandalone(),
    canPrompt: s.deferred !== null,
    async prompt(): Promise<boolean> {
      const e = state.deferred;
      if (!e) return false;
      await e.prompt();
      const { outcome } = await e.userChoice;
      set({ deferred: null });
      return outcome === "accepted";
    },
  };
}
