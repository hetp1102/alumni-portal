import { describe, expect, it } from "vitest";
import { buildIcs } from "@/lib/ics";

const base = { uid: "b1@alumni-portal", start: new Date("2026-03-10T04:30:00Z"), end: new Date("2026-03-10T05:15:00Z"), summary: "Mock interview", organizerEmail: "a@x.edu", attendeeEmail: "s@x.edu", now: new Date("2026-03-01T00:00:00Z") };

describe("buildIcs", () => {
  it("emits a valid UTC event with CRLF line endings", () => {
    const ics = buildIcs(base);
    expect(ics).toContain("BEGIN:VCALENDAR\r\n");
    expect(ics).toContain("DTSTART:20260310T043000Z\r\n");
    expect(ics).toContain("DTEND:20260310T051500Z\r\n");
    expect(ics).toContain("STATUS:CONFIRMED");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics.replace(/\r\n/g, "")).not.toContain("\n");
  });
  it("escapes special characters", () => {
    expect(buildIcs({ ...base, summary: "A, B; C\nD" })).toContain("SUMMARY:A\\, B\\; C\\nD");
  });
  it("folds long lines at 75 octets", () => {
    const ics = buildIcs({ ...base, description: "x".repeat(300) });
    for (const line of ics.split("\r\n")) expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
  });
  it("marks cancellations", () => {
    const ics = buildIcs({ ...base, method: "CANCEL" });
    expect(ics).toContain("METHOD:CANCEL");
    expect(ics).toContain("STATUS:CANCELLED");
  });
});
