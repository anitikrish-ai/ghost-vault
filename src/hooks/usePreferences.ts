import { useCallback, useEffect, useState } from "react";
import { loadPreferences, savePreferences, DEFAULT_PREFERENCES, type Preferences } from "../storage/preferences";

export function useResolvedTheme(choice: Preferences["theme"]): "light" | "dark" {
  const query = "(prefers-color-scheme: dark)";
  const [systemDark, setSystemDark] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const onChange = () => setSystemDark(media.matches);
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);
  return choice === "system" ? (systemDark ? "dark" : "light") : choice;
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<Preferences>(loadPreferences);
  const update = useCallback((patch: Partial<Preferences>) => {
    setPrefs((current) => {
      const next = { ...current, ...patch };
      savePreferences(next);
      return next;
    });
  }, []);
  const reset = useCallback(() => setPrefs(DEFAULT_PREFERENCES), []);
  return { prefs, update, reset };
}
