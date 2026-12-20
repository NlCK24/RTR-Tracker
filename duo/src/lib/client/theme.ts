"use client";

export type ThemePref = "system" | "light" | "dark";
const KEY = "duo:theme";
export const THEME_COLORS = { light: "#ffffff", dark: "#1a2125" } as const;

export function getThemePref(): ThemePref {
  const v = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
  return v === "light" || v === "dark" ? v : "system";
}

function resolve(pref: ThemePref): "light" | "dark" {
  if (pref !== "system") return pref;
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Apply the theme class and keep the iOS status bar / theme-color in step. */
export function applyTheme(pref: ThemePref = getThemePref(), animate = false) {
  const mode = resolve(pref);
  const root = document.documentElement;
  if (animate) {
    root.classList.add("theme-anim");
    setTimeout(() => root.classList.remove("theme-anim"), 300);
  }
  root.classList.toggle("dark", mode === "dark");
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => {
    const media = m.getAttribute("media");
    // System: restore the media-query pair. Override: force both to the chosen color.
    m.setAttribute("content", pref === "system" ? (media?.includes("dark") ? THEME_COLORS.dark : THEME_COLORS.light) : THEME_COLORS[mode]);
  });
}

export function setThemePref(pref: ThemePref) {
  if (pref === "system") localStorage.removeItem(KEY);
  else localStorage.setItem(KEY, pref);
  applyTheme(pref, true);
}

/** Follow iOS Appearance changes (e.g. automatic dark mode at sunset). */
export function watchSystemTheme() {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const on = () => getThemePref() === "system" && applyTheme("system", true);
  mq.addEventListener("change", on);
  return () => mq.removeEventListener("change", on);
}
