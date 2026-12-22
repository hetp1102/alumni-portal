import { formatInTimeZone, fromZonedTime } from "date-fns-tz";

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Interpret a "YYYY-MM-DDTHH:mm" wall-clock value in `tz` and return the UTC instant. */
export function localToUtc(local: string, tz: string): Date {
  const d = fromZonedTime(local, tz);
  if (Number.isNaN(d.getTime())) throw new Error("Invalid date or time");
  return d;
}

export function formatDateTime(date: Date, tz: string): string {
  return formatInTimeZone(date, isValidTimeZone(tz) ? tz : "UTC", "EEE d MMM yyyy, h:mm a (zzz)");
}

export function formatDate(date: Date, tz: string): string {
  return formatInTimeZone(date, isValidTimeZone(tz) ? tz : "UTC", "d MMM yyyy");
}
