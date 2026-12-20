// Soft pastel palette, Skylight-style. Keys are stored on User.color / Event.color.
// bg/border/text are CSS variables (defined in globals.css) so they adapt to
// light/dark mode; dot is a fixed hex that reads well on both.
const KEYS = ["sky", "rose", "lilac", "sage", "butter", "peach", "mint"] as const;
const DOTS: Record<(typeof KEYS)[number], string> = {
  sky: "#5fb0cc",
  rose: "#e07b72",
  lilac: "#9583cf",
  sage: "#6db57d",
  butter: "#e3b93b",
  peach: "#ee9a5a",
  mint: "#3fb8a3",
};

export type ColorKey = (typeof KEYS)[number];
export const COLOR_KEYS: ColorKey[] = [...KEYS];
export const SHARED_COLOR: ColorKey = "mint";

export function color(key: string | null | undefined) {
  const k: ColorKey = KEYS.includes(key as ColorKey) ? (key as ColorKey) : "sky";
  return { bg: `var(--pal-${k}-bg)`, border: `var(--pal-${k}-border)`, text: `var(--pal-${k}-text)`, dot: DOTS[k] };
}
