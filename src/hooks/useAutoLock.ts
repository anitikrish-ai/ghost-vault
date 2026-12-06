import { useEffect, useRef } from "react";

interface Options {
  enabled: boolean;
  /** Idle time in milliseconds. 0 disables the idle timer. */
  idleMs: number;
  lockOnHide: boolean;
  onLock: (reason: "idle" | "hidden") => void;
}

const ACTIVITY_EVENTS = ["pointerdown", "pointermove", "keydown", "touchstart", "wheel", "scroll"] as const;

/**
 * Locks after a period of inactivity and, optionally, when the tab is hidden.
 * Uses timestamps, so throttled background timers cannot delay a lock.
 */
export function useAutoLock({ enabled, idleMs, lockOnHide, onLock }: Options) {
  const lastActivity = useRef(Date.now());
  const callback = useRef(onLock);
  callback.current = onLock;

  useEffect(() => {
    if (!enabled) return;
    lastActivity.current = Date.now();
    const touch = () => {
      lastActivity.current = Date.now();
    };
    const check = () => {
      if (idleMs > 0 && Date.now() - lastActivity.current >= idleMs) callback.current("idle");
    };
    const onVisibility = () => {
      if (document.hidden) {
        if (lockOnHide) callback.current("hidden");
      } else {
        check();
      }
    };
    ACTIVITY_EVENTS.forEach((name) =>
      window.addEventListener(name, touch, { passive: true, capture: true }),
    );
    document.addEventListener("visibilitychange", onVisibility);
    const interval = window.setInterval(check, 1000);
    return () => {
      ACTIVITY_EVENTS.forEach((name) => window.removeEventListener(name, touch, { capture: true }));
      document.removeEventListener("visibilitychange", onVisibility);
      window.clearInterval(interval);
    };
  }, [enabled, idleMs, lockOnHide]);
}
