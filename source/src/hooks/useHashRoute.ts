import { useEffect, useState } from "react";

export type Route = "home" | "privacy" | "terms" | "security" | "help";
const PAGES: readonly string[] = ["privacy", "terms", "security", "help"];

function read(): Route {
  const hash = window.location.hash.replace(/^#/, "");
  return PAGES.includes(hash) ? (hash as Route) : "home";
}

export function useHashRoute(): [Route, (route: Route) => void] {
  const [route, setRoute] = useState<Route>(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const go = (next: Route) => {
    if (next === "home") {
      history.pushState(null, "", window.location.pathname + window.location.search);
      setRoute("home");
    } else {
      window.location.hash = next;
    }
  };
  return [route, go];
}
