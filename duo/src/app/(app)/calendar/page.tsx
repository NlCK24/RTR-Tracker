import { Suspense } from "react";
import { CalendarView } from "@/components/calendar/CalendarView";

export default function Page() {
  return (
    <Suspense>
      <CalendarView />
    </Suspense>
  );
}
