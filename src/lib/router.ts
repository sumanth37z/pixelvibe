import { useSyncExternalStore } from "react";

export type RouteName = "dashboard" | "upload" | "gallery" | "processing" | "image" | "settings";

export interface Route {
  name: RouteName;
  id?: string;
  params: URLSearchParams;
}

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

const getSnapshot = () => window.location.hash;

export function parseHash(hash: string): Route {
  const raw = hash.replace(/^#/, "") || "/";
  const [path, query = ""] = raw.split("?");
  const parts = path.split("/").filter(Boolean);
  const params = new URLSearchParams(query);
  switch (parts[0]) {
    case "upload":
      return { name: "upload", params };
    case "gallery":
      return { name: "gallery", params };
    case "processing":
      return { name: "processing", id: parts[1], params };
    case "image":
      return { name: "image", id: parts[1], params };
    case "settings":
      return { name: "settings", params };
    default:
      return { name: "dashboard", params };
  }
}

export function useHash(): string {
  return useSyncExternalStore(subscribe, getSnapshot, () => "");
}

export function useRoute(): Route {
  return parseHash(useHash());
}

export function navigate(path: string) {
  window.location.hash = path;
}

export const paths = {
  dashboard: "/",
  upload: "/upload",
  gallery: "/gallery",
  processing: (id?: string) => (id ? `/processing/${id}` : "/processing"),
  image: (id: string) => `/image/${id}`,
  settings: "/settings",
};
