// Sidekick: a small, on-device natural-language parser for quick capture.
// It's rule-based (chrono-node for dates) — no data leaves the phone. The
// `Intent` contract is deliberately simple so an LLM backend could replace
// `parseIntent` later without touching the UI.
import * as chrono from "chrono-node";
import { dayKey } from "./dates";

export type Intent =
  | { kind: "event"; title: string; start?: string; end?: string; allDay: boolean; who: "me" | "partner" | "both" }
  | { kind: "task"; title: string; dueDate?: string; who: "me" | "partner" | "both" }
  | { kind: "meal"; title: string; date: string }
  | { kind: "item"; items: string[]; listHint?: string };

const clean = (s: string) => s.replace(/\s{2,}/g, " ").replace(/^[\s,.:;-]+|[\s,.:;-]+$/g, "").trim();
const cap = (s: string) => (s.charAt(0).toUpperCase() + s.slice(1)).replace(/\u2063nite\u2063/g, "night");

function who(text: string, partnerName?: string): { who: "me" | "partner" | "both"; rest: string } {
  const p = partnerName?.toLowerCase();
  let rest = text;
  let w: "me" | "partner" | "both" = "me";
  if (/\b(we|us|our|together|both)\b/i.test(text)) w = "both";
  if (p && new RegExp(`\\b(for|assign(ed)? to)\\s+${p}\\b`, "i").test(text)) {
    w = "partner";
    rest = rest.replace(new RegExp(`\\b(for|assign(ed)? to)\\s+${p}\\b`, "i"), "");
  }
  rest = rest.replace(/\b(for )?(both of us|us both|together)\b/i, "");
  return { who: w, rest };
}

export function parseIntent(input: string, opts: { partnerName?: string; now?: Date } = {}): Intent | null {
  const now = opts.now ?? new Date();
  // "Date night", "movie night"… are names, not times: hide "night" from chrono.
  const KEEP = /^(to|this|tomorrow|last|next|at|on|the|mon|tue|wed|thu|fri|sat|sun)\w*$/i;
  let text = input.trim().replace(/\b(\w+)\s+night\b/gi, (m, w: string) => (KEEP.test(w) ? m : `${w} \u2063nite\u2063`));
  if (!text) return null;

  // List items: "buy milk and eggs", "add oat milk to groceries", "groceries: x, y"
  const listMatch =
    text.match(/^(?:add\s+)?(.+?)\s+to\s+(?:the\s+)?(?:my\s+|our\s+)?([\w ]+?)\s*(?:list)?$/i) ??
    text.match(/^([\w ]+?)\s*(?:list)?\s*:\s*(.+)$/i);
  if (/^(buy|get|pick up|grab)\s+/i.test(text) && !chrono.parse(text, now).length) {
    const items = text.replace(/^(buy|get|pick up|grab)\s+/i, "").split(/,|\band\b/).map(clean).filter(Boolean).map(cap);
    return { kind: "item", items, listHint: "grocer" };
  }
  if (listMatch && /^add\s/i.test(text)) {
    const items = listMatch[1].split(/,|\band\b/).map(clean).filter(Boolean).map(cap);
    return { kind: "item", items, listHint: listMatch[2].toLowerCase() };
  }
  if (listMatch && text.includes(":") && /grocer|list|errand|shop/i.test(listMatch[1])) {
    return { kind: "item", items: listMatch[2].split(/,|\band\b/).map(clean).filter(Boolean).map(cap), listHint: listMatch[1].toLowerCase() };
  }

  // Ignore vague matches like "weekend" when a concrete date is also present.
  const results = chrono.parse(text, now, { forwardDate: true });
  const parsed = results.find((r) => !/^(this |the )?(weekend|week)$/i.test(r.text.trim())) ?? results[0];
  const groupHint = /\b(we|us|our|together|both)\b/i.test(text);
  const strip = (s: string) => (parsed ? s.replace(parsed.text, " ") : s);

  // Meals: "tacos for dinner tuesday", "dinner: pasta on friday"
  const meal = text.match(/^(?:dinner|supper)\s*[:-]\s*(.+)$/i) ?? text.match(/^(.+?)\s+for\s+dinner\b/i);
  if (meal) {
    const date = parsed ? dayKey(parsed.start.date()) : dayKey(now);
    const title = clean(strip(meal[1]).replace(/\b(on|this|next)\s*$/i, ""));
    if (title) return { kind: "meal", title: cap(title), date };
  }

  // Tasks: "todo ...", "remind me to ...", "chore: ...", "need to ..."
  const task = text.match(/^(?:todo|to-do|task|chore|remind me to|remember to|need to|we need to|i need to)\s*:?\s+(.+)$/i);
  if (task) {
    const w = who(task[1], opts.partnerName);
    if (groupHint && w.who === "me") w.who = "both";
    const title = clean(strip(w.rest).replace(/\b(by|on|due|before)\s*$/i, ""));
    return { kind: "task", title: cap(title), dueDate: parsed ? dayKey(parsed.start.date()) : undefined, who: w.who };
  }

  // Anything with a date/time becomes an event.
  if (parsed) {
    const w = who(text, opts.partnerName);
    text = clean(strip(w.rest).replace(/\b(at|on|from|this|next|by)\s*$/i, "").replace(/^\s*(at|on)\b/i, ""));
    const hasTime = parsed.start.isCertain("hour");
    const start = parsed.start.date();
    const end = parsed.end?.date() ?? new Date(start.getTime() + 60 * 60_000);
    return { kind: "event", title: cap(text || "New event"), start: start.toISOString(), end: end.toISOString(), allDay: !hasTime, who: w.who };
  }

  // Fallback: a task.
  const w = who(text, opts.partnerName);
  return { kind: "task", title: cap(clean(w.rest)), who: w.who };
}
