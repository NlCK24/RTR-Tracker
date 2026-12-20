"use client";

import { useApp } from "./AppProvider";
import { EventSheet, type EventPreset } from "./EventSheet";
import { TaskSheet } from "./TaskSheet";
import { MealSheet } from "./MealSheet";
import { ItemSheet } from "./ItemSheet";

/** Global create/edit sheets driven by AppProvider.openCreate(kind, preset). */
export function CreateSheets() {
  const { create, closeCreate } = useApp();
  const p = create.preset as never;
  return (
    <>
      <EventSheet open={create.kind === "event"} preset={p as EventPreset} onClose={closeCreate} />
      <TaskSheet open={create.kind === "task"} preset={p} onClose={closeCreate} />
      <MealSheet open={create.kind === "meal"} preset={p} onClose={closeCreate} />
      <ItemSheet open={create.kind === "item"} preset={p} onClose={closeCreate} />
    </>
  );
}
