// Realistic sample content for a new couple's household. Every row is tagged
// isDemo=true so "Clear demo data" can remove it without touching real data.
// Importable from both Next.js and the tsx seed script (no server-only deps).
import type { PrismaClient } from "@prisma/client";

type Who = { me: string; partner: string | null };

/**
 * Demo times are built in the *user's* time zone, not the server's (servers
 * usually run in UTC). `tzOffset` is the browser's `getTimezoneOffset()`.
 */
function clock(tzOffset: number) {
  const local = new Date(Date.now() - tzOffset * 60_000); // UTC fields == user wall time
  const y = local.getUTCFullYear(), m = local.getUTCMonth(), d = local.getUTCDate();
  const at = (dayOffset: number, h: number, min = 0) => new Date(Date.UTC(y, m, d + dayOffset, h, min) + tzOffset * 60_000);
  const key = (dayOffset: number) => new Date(Date.UTC(y, m, d + dayOffset)).toISOString().slice(0, 10);
  const allDay = (dayOffset: number, days = 1) => ({
    start: new Date(`${key(dayOffset)}T00:00:00Z`),
    end: new Date(new Date(`${key(dayOffset)}T00:00:00Z`).getTime() + days * 864e5),
    allDay: true,
  });
  const weekday = new Date(Date.UTC(y, m, d)).getUTCDay();
  return { at, key, allDay, weekday };
}

export async function seedDemo(db: PrismaClient, householdId: string, who: Who, tzOffset = new Date().getTimezoneOffset()) {
  const { at, key, allDay, weekday } = clock(tzOffset);
  const me = [who.me];
  const gf = who.partner ? [who.partner] : [];
  const both: string[] = [];

  const events = [
    { title: "Coffee with Diane", start: at(0, 9, 45), end: at(0, 11), assigneeIds: me, location: "Blue Bottle" },
    { title: "Grocery run", start: at(0, 17, 30), end: at(0, 18, 15), assigneeIds: both },
    { title: "Pilates", start: at(0, 7), end: at(0, 8), assigneeIds: gf },
    { title: "Dentist", start: at(1, 10, 30), end: at(1, 11, 30), assigneeIds: gf, location: "Smile Studio" },
    { title: "Pick up dry cleaning", start: at(1, 12, 15), end: at(1, 12, 45), assigneeIds: me },
    { title: "Date night 🍝", start: at(1, 19, 30), end: at(1, 22), assigneeIds: both, location: "Lucia's Trattoria" },
    { title: "Team offsite", ...allDay(2), assigneeIds: me },
    { title: "Pottery class", start: at(2, 18, 30), end: at(2, 20), assigneeIds: gf },
    { title: "Emma's birthday party", start: at(3, 13), end: at(3, 16), assigneeIds: both, location: "Emma's place" },
    { title: "Golf", start: at(3, 8), end: at(3, 11, 30), assigneeIds: me },
    { title: "Weekend hike", ...allDay(4), assigneeIds: both, notes: "Trailhead at 8 — bring snacks!" },
    { title: "Farmers market", start: at(4, 9), end: at(4, 10, 30), assigneeIds: both },
    { title: "Book club", start: at(5, 19), end: at(5, 21), assigneeIds: gf },
    { title: "Haircut", start: at(6, 12), end: at(6, 12, 45), assigneeIds: me },
    { title: "Movie night 🍿", start: at(-1, 20), end: at(-1, 22, 30), assigneeIds: both },
    { title: "Anniversary 💕", ...allDay(12), assigneeIds: both },
  ];
  await db.event.createMany({
    data: events.map((e) => ({ allDay: false, ...e, householdId, isDemo: true, createdById: who.me })),
  });
  // A recurring local event (expanded by the API).
  await db.event.create({
    data: {
      householdId,
      title: "Sunday reset & plan the week",
      start: at(((7 - weekday) % 7) || 7, 18),
      end: at(((7 - weekday) % 7) || 7, 18, 30),
      assigneeIds: both,
      rrule: "FREQ=WEEKLY",
      isDemo: true,
      createdById: who.me,
    },
  });

  const tasks = [
    { title: "Take out recycling", emoji: "♻️", recurrence: "WEEKLY", dueDate: key(1), points: 2, assigneeIds: me },
    { title: "Water the plants", emoji: "🪴", recurrence: "WEEKLY", dueDate: key(0), points: 1, assigneeIds: gf },
    { title: "Book anniversary dinner", emoji: "💐", dueDate: key(3), points: 5, assigneeIds: me },
    { title: "Laundry", emoji: "🧺", recurrence: "WEEKLY", dueDate: key(2), points: 3, assigneeIds: both },
    { title: "Clean bathroom", emoji: "🧽", recurrence: "WEEKLY", dueDate: key(4), points: 4, assigneeIds: gf },
    { title: "Pay electric bill", emoji: "💡", recurrence: "MONTHLY", dueDate: key(5), points: 2, assigneeIds: me },
    { title: "Plan summer trip", emoji: "✈️", dueDate: null, points: 5, assigneeIds: both },
    { title: "Make bed", emoji: "🛏️", recurrence: "DAILY", dueDate: key(0), points: 1, assigneeIds: both },
  ] as const;
  for (const t of tasks)
    await db.task.create({ data: { ...t, assigneeIds: [...t.assigneeIds], householdId, isDemo: true, createdById: who.me } });

  await db.reward.createMany({
    data: [
      { title: "Pick date night", emoji: "🎟️", cost: 10 },
      { title: "Breakfast in bed", emoji: "🥞", cost: 15 },
      { title: "Skip a chore", emoji: "🛋️", cost: 8 },
      { title: "Choose the movie", emoji: "🎬", cost: 5 },
      { title: "30-min massage", emoji: "💆", cost: 20 },
    ].map((r) => ({ ...r, householdId, isDemo: true })),
  });

  const meals: { off: number; title: string; ingredients: string[]; cook?: string | null }[] = [
    { off: 0, title: "Sheet-pan lemon chicken", ingredients: ["Chicken thighs", "Lemons", "Baby potatoes", "Rosemary"], cook: who.me },
    { off: 1, title: "Out — date night", ingredients: [] },
    { off: 2, title: "Veggie tacos", ingredients: ["Tortillas", "Black beans", "Avocados", "Lime", "Cilantro"], cook: who.partner },
    { off: 3, title: "Salmon & rice bowls", ingredients: ["Salmon fillets", "Jasmine rice", "Cucumber", "Edamame"], cook: who.me },
    { off: 4, title: "Homemade pizza night", ingredients: ["Pizza dough", "Mozzarella", "Basil", "Tomato sauce"] },
    { off: 5, title: "Leftovers", ingredients: [] },
    { off: 6, title: "Pasta primavera", ingredients: ["Penne", "Zucchini", "Cherry tomatoes", "Parmesan"], cook: who.partner },
  ];
  await db.meal.createMany({
    data: meals.map((m) => ({ householdId, date: key(m.off), title: m.title, ingredients: m.ingredients, cookId: m.cook ?? null, isDemo: true })),
  });

  const grocery = await db.list.create({ data: { householdId, name: "Groceries", emoji: "🛒", kind: "GROCERY", sortOrder: 0, isDemo: true } });
  const errands = await db.list.create({ data: { householdId, name: "Errands", emoji: "📌", kind: "TODO", sortOrder: 1, isDemo: true } });
  const ideas = await db.list.create({ data: { householdId, name: "Date ideas", emoji: "💡", kind: "OTHER", sortOrder: 2, isDemo: true } });
  const items: [string, string[], number?][] = [
    [grocery.id, ["Oat milk", "Eggs", "Sourdough", "Bananas", "Coffee beans", "Greek yogurt"]],
    [grocery.id, ["Paper towels"], 1],
    [errands.id, ["Return Amazon package", "Get car washed", "Drop off donations"]],
    [ideas.id, ["Sunset picnic at the bluff", "Cooking class", "Mini golf", "Try the new ramen spot"]],
  ];
  for (const [listId, texts, checked] of items)
    await db.listItem.createMany({
      data: texts.map((text) => ({ listId, text, checked: Boolean(checked), isDemo: true, createdById: who.me })),
    });

  await db.photo.createMany({
    data: [
      { caption: "Our first apartment key 🔑", takenOn: key(-120), isMilestone: true },
      { caption: "Beach day", takenOn: key(-40) },
      { caption: "Sunday pancakes", takenOn: key(-12) },
      { caption: "Concert night!", takenOn: key(-5) },
      { caption: "6 months together 💕", takenOn: key(-60), isMilestone: true },
      { caption: "Farmers market haul", takenOn: key(-2) },
    ].map((p, i) => ({ ...p, householdId, uploaderId: who.me, storageKey: `demo:${i}`, mimeType: "image/svg+xml", width: 800, height: i % 2 ? 1000 : 800, isDemo: true })),
  });
}

/** Remove all demo rows in a household (real data is untouched). */
export async function clearDemo(db: PrismaClient, householdId: string) {
  await db.$transaction([
    db.listItem.deleteMany({ where: { isDemo: true, list: { householdId } } }),
    db.list.deleteMany({ where: { householdId, isDemo: true, items: { none: {} } } }),
    db.event.deleteMany({ where: { householdId, isDemo: true } }),
    db.task.deleteMany({ where: { householdId, isDemo: true } }),
    db.reward.deleteMany({ where: { householdId, isDemo: true } }),
    db.meal.deleteMany({ where: { householdId, isDemo: true } }),
    db.photo.deleteMany({ where: { householdId, isDemo: true } }),
  ]);
}

export async function hasDemo(db: PrismaClient, householdId: string) {
  const [e, t] = await Promise.all([
    db.event.count({ where: { householdId, isDemo: true } }),
    db.task.count({ where: { householdId, isDemo: true } }),
  ]);
  return e + t > 0;
}
