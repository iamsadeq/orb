import { useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";
import { useBackend } from "../../core/backend";
import { addDays } from "../../core/dates";
import { plansOn, type Plan } from "./plans";

/** Far enough for a computer that stays on while nobody uses it. */
const DAYS = 8;

/**
 * Names the plans of the next days that have a time, so that Windows can say
 * when it has come. Only the pages know the calendars that repeated ones follow.
 */
export function useReminders(today: string | undefined) {
  const { data: plans } = useBackend<Plan[]>("calendar_plans");
  const days = today ? Array.from({ length: DAYS }, (_, ahead) => addDays(today, ahead)) : [];
  const coming = days.flatMap((day) =>
    plansOn(plans ?? [], day)
      .filter(({ time }) => time !== null)
      .map(({ time, text }) => ({ day, time, text })),
  );
  // Sent again only if it has changed, however often the widget is drawn.
  const known = today && plans ? JSON.stringify(coming) : null;
  useEffect(() => {
    if (known) void invoke("calendar_expect", { coming: JSON.parse(known) });
  }, [known]);
}
