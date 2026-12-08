import { useEffect, useState } from "react";

/** True while the window is not focused (or the tab is hidden) and the shield is enabled. */
export function usePrivacyShield(enabled: boolean): boolean {
  const [away, setAway] = useState(false);
  useEffect(() => {
    if (!enabled) {
      setAway(false);
      return;
    }
    const update = () => setAway(document.hidden || !document.hasFocus());
    window.addEventListener("blur", update);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.removeEventListener("blur", update);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, [enabled]);
  return enabled && away;
}
