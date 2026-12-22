import { describe, expect, it } from "vitest";
import { formatDateTime, isValidTimeZone, localToUtc } from "@/lib/time";

describe("time helpers", () => {
  it("converts local wall-clock time to UTC", () => {
    expect(localToUtc("2026-03-10T10:00", "Asia/Kolkata").toISOString()).toBe("2026-03-10T04:30:00.000Z");
    expect(localToUtc("2026-07-01T09:00", "America/New_York").toISOString()).toBe("2026-07-01T13:00:00.000Z");
  });
  it("handles daylight saving boundaries", () => {
    expect(localToUtc("2026-01-15T09:00", "America/New_York").toISOString()).toBe("2026-01-15T14:00:00.000Z");
  });
  it("validates time zones", () => {
    expect(isValidTimeZone("Asia/Kolkata")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
  });
  it("formats in the viewer's zone, falling back to UTC", () => {
    const d = new Date("2026-03-10T04:30:00Z");
    expect(formatDateTime(d, "Asia/Kolkata")).toContain("10:00 AM");
    expect(formatDateTime(d, "bogus")).toContain("4:30 AM");
  });
});
