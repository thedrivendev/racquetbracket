/** All event times are entered and shown in one club time zone (APP_TIME_ZONE). */
export const APP_TIME_ZONE = process.env.NEXT_PUBLIC_APP_TIME_ZONE || "America/New_York";

function tzOffsetMs(date: Date, timeZone: string) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return asUtc - date.getTime();
}

/** "2026-12-20T18:30" wall-clock time in APP_TIME_ZONE -> ISO UTC string. */
export function localInputToIso(value: string | null | undefined): string | null {
  if (!value) return null;
  const guess = new Date(`${value}:00Z`);
  if (Number.isNaN(guess.getTime())) return null;
  let utc = guess.getTime() - tzOffsetMs(guess, APP_TIME_ZONE);
  utc = guess.getTime() - tzOffsetMs(new Date(utc), APP_TIME_ZONE); // settle DST edges
  return new Date(utc).toISOString();
}

/** ISO UTC -> value for <input type="datetime-local"> in APP_TIME_ZONE. */
export function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() + tzOffsetMs(d, APP_TIME_ZONE)).toISOString().slice(0, 16);
}

export function formatEventTime(iso: string | null | undefined): string {
  if (!iso) return "Date TBD";
  return new Date(iso).toLocaleString("en-US", {
    timeZone: APP_TIME_ZONE,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
