import { z } from "zod";

const dayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const ids = z.array(z.string()).max(8).default([]);

export const SignupIn = z.object({
  name: z.string().trim().min(1).max(40),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(200),
});
export const LoginIn = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

const tzOffset = z.number().int().min(-840).max(840).optional();
export const HouseholdIn = z.object({ name: z.string().trim().min(1).max(60), withDemo: z.boolean().default(true), tzOffset });
export const DemoIn = z.object({ tzOffset });
export const JoinIn = z.object({ code: z.string().trim().toUpperCase().min(4).max(12) });
export const HouseholdPatch = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
});
export const MePatch = z.object({ name: z.string().trim().min(1).max(40).optional(), color: z.string().max(20).optional() });

export const EventIn = z.object({
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(4000).nullish(),
  location: z.string().max(300).nullish(),
  start: z.coerce.date(),
  end: z.coerce.date(),
  allDay: z.boolean().default(false),
  color: z.string().max(20).nullish(),
  assigneeIds: ids,
  rrule: z.string().max(300).nullish(),
});
export const EventPatch = EventIn.partial();

export const TaskIn = z.object({
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(4000).nullish(),
  emoji: z.string().max(8).nullish(),
  assigneeIds: ids,
  dueDate: dayKey.nullish(),
  recurrence: z.enum(["NONE", "DAILY", "WEEKLY", "MONTHLY"]).default("NONE"),
  points: z.number().int().min(0).max(100).default(0),
});
export const TaskPatch = TaskIn.partial().extend({ completed: z.boolean().optional() });

export const RewardIn = z.object({ title: z.string().trim().min(1).max(100), emoji: z.string().max(8).default("🎁"), cost: z.number().int().min(1).max(1000) });

export const MealIn = z.object({
  date: dayKey,
  slot: z.enum(["BREAKFAST", "LUNCH", "DINNER"]).default("DINNER"),
  title: z.string().trim().min(1).max(200),
  notes: z.string().max(4000).nullish(),
  recipeUrl: z.string().url().max(1000).nullish().or(z.literal("")),
  ingredients: z.array(z.string().trim().min(1).max(120)).max(60).default([]),
  cookId: z.string().nullish(),
});
export const MealPatch = MealIn.partial();

export const ListIn = z.object({
  name: z.string().trim().min(1).max(60),
  emoji: z.string().max(8).default("📝"),
  kind: z.enum(["GROCERY", "TODO", "OTHER"]).default("OTHER"),
});
export const ListPatch = ListIn.partial();
export const ItemIn = z.object({ text: z.string().trim().min(1).max(200), quantity: z.string().max(40).nullish(), id: z.string().max(40).optional() });
export const ItemPatch = z.object({ text: z.string().trim().min(1).max(200).optional(), quantity: z.string().max(40).nullish(), checked: z.boolean().optional() });

export const PhotoPatch = z.object({ caption: z.string().max(300).nullish(), isMilestone: z.boolean().optional(), takenOn: dayKey.nullish() });

export const PushSubIn = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});
