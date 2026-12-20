import { useSyncExternalStore } from "react";

export type Route =
  | { name: "sell" }
  | { name: "products" }
  | { name: "history" }
  | { name: "day"; id: string }
  | { name: "compare"; a: string; b: string }
  | { name: "settings" }
  | { name: "install" }
  | { name: "post" }
  | { name: "bring" };

export function parseHash(hash: string): Route {
  const parts = hash.replace(/^#\/?/, "").split("/").filter(Boolean).map(decodeURIComponent);
  const [head, a, b] = parts;
  switch (head) {
    case "products":
      return { name: "products" };
    case "history":
      return { name: "history" };
    case "day":
      return a ? { name: "day", id: a } : { name: "history" };
    case "compare":
      return a && b ? { name: "compare", a, b } : { name: "history" };
    case "settings":
      return { name: "settings" };
    case "install":
      return { name: "install" };
    case "post":
      return { name: "post" };
    case "bring":
      return { name: "bring" };
    default:
      return { name: "sell" };
  }
}

export function href(route: Route): string {
  switch (route.name) {
    case "day":
      return `#/day/${encodeURIComponent(route.id)}`;
    case "compare":
      return `#/compare/${encodeURIComponent(route.a)}/${encodeURIComponent(route.b)}`;
    default:
      return `#/${route.name}`;
  }
}

export function go(route: Route): void {
  window.location.hash = href(route);
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return parseHash(hash);
}
