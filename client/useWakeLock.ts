import { useEffect } from "react";

/**
 * Keep the screen from dimming or locking while the calling component is
 * shown. The browser drops the lock whenever the page is hidden, so it is
 * taken again each time the page comes back. Where the Screen Wake Lock API
 * isn't supported, or the browser refuses (say, in battery saver), the screen
 * just sleeps as usual.
 */
export function useWakeLock(): void {
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
    let stopped = false;
    let lock: WakeLockSentinel | null = null;

    async function acquire() {
      if (document.visibilityState !== "visible" || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request("screen");
        if (stopped) next.release();
        else lock = next;
      } catch {
        // Not allowed right now; carry on without it.
      }
    }

    const onVisibility = () => void acquire();
    document.addEventListener("visibilitychange", onVisibility);
    acquire();
    return () => {
      stopped = true;
      document.removeEventListener("visibilitychange", onVisibility);
      lock?.release();
    };
  }, []);
}
