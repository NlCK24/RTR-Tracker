// Client-side shapes of API responses (dates arrive as ISO strings).
export type Member = { id: string; name: string; color: string };
export type Me = {
  user: { id: string; name: string; email: string; color: string };
  household: { id: string; name: string; inviteCode: string; latitude: number | null; longitude: number | null; hasDemo: boolean } | null;
  members: Member[];
};
export type CalEvent = {
  id: string;
  title: string;
  notes: string | null;
  location: string | null;
  start: string;
  end: string;
  allDay: boolean;
  color: string | null;
  assigneeIds: string[];
  rrule: string | null;
  source: "LOCAL" | "GOOGLE" | "ICS";
  occurrence?: string;
  editable: boolean;
};
export type Task = {
  id: string;
  title: string;
  notes: string | null;
  emoji: string | null;
  assigneeIds: string[];
  dueDate: string | null;
  recurrence: "NONE" | "DAILY" | "WEEKLY" | "MONTHLY";
  points: number;
  completedAt: string | null;
  completedById: string | null;
  lastCompletion: { userId: string; createdAt: string; dueDate: string | null } | null;
};
export type Meal = {
  id: string;
  date: string;
  slot: "BREAKFAST" | "LUNCH" | "DINNER";
  title: string;
  notes: string | null;
  recipeUrl: string | null;
  ingredients: string[];
  cookId: string | null;
};
export type ListItem = { id: string; listId: string; text: string; quantity: string | null; checked: boolean; checkedById: string | null; sourceMealId: string | null };
export type List = { id: string; name: string; emoji: string; kind: "GROCERY" | "TODO" | "OTHER"; items: ListItem[] };
export type Photo = { id: string; caption: string | null; takenOn: string | null; isMilestone: boolean; uploaderId: string; width: number | null; height: number | null; createdAt: string };
export type Reward = { id: string; title: string; emoji: string; cost: number };
export type RewardsData = {
  rewards: Reward[];
  balances: Record<string, { earned: number; spent: number; balance: number }>;
  recent: { id: string; userId: string; title: string; emoji: string; cost: number; createdAt: string }[];
};
