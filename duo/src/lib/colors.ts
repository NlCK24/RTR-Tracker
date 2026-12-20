// Soft pastel palette, Skylight-style. Keys are stored on User.color / Event.color.
export const PALETTE = {
  sky: { bg: "#dbeef4", border: "#a9d4e3", dot: "#5fb0cc", text: "#1f4f60" },
  rose: { bg: "#f8dcd9", border: "#efb3ad", dot: "#e07b72", text: "#6b2a25" },
  lilac: { bg: "#e6e0f3", border: "#c8bce6", dot: "#9583cf", text: "#3e3266" },
  sage: { bg: "#dcefe0", border: "#b2dabb", dot: "#6db57d", text: "#285a33" },
  butter: { bg: "#fbf0cf", border: "#f1db93", dot: "#e3b93b", text: "#6a5310" },
  peach: { bg: "#fde3cf", border: "#f6c39b", dot: "#ee9a5a", text: "#6e3b12" },
  mint: { bg: "#d6f1ec", border: "#a3ded3", dot: "#3fb8a3", text: "#16524a" },
} as const;

export type ColorKey = keyof typeof PALETTE;
export const COLOR_KEYS = Object.keys(PALETTE) as ColorKey[];
export const SHARED_COLOR: ColorKey = "mint";

export function color(key: string | null | undefined) {
  return PALETTE[(key as ColorKey) in PALETTE ? (key as ColorKey) : "sky"];
}
