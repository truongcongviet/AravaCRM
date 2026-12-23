"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";

export type Theme = "light" | "dark";

// The same key and rule as the inline script in app/layout.tsx, which sets the
// theme before the first paint: the saved choice, otherwise the system setting.
const KEY = "theme";
const DARK = "(prefers-color-scheme: dark)";

function current(): Theme {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "dark" || saved === "light") return saved;
  } catch {
    // storage blocked: follow the system
  }
  return matchMedia(DARK).matches ? "dark" : "light";
}

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function subscribe(listener: () => void) {
  listeners.add(listener);
  // the system setting and other tabs can change it too
  const media = matchMedia(DARK);
  media.addEventListener("change", listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", listener);
    window.removeEventListener("storage", listener);
  };
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // still applies to this page
  }
  document.documentElement.setAttribute("data-theme", theme);
  emit();
}

// The theme in use. Call it once high in the tree: it also keeps <html> in step
// when the system setting changes, and after React's remount in development.
export function useTheme(): Theme {
  const theme = useSyncExternalStore(subscribe, current, () => "light" as Theme);
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);
  return theme;
}
