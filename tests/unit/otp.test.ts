import { describe, expect, it } from "vitest";
import { generateCode, hashCode, hashesEqual, isExpired } from "@/lib/otp";

describe("otp helpers", () => {
  it("generates 6 digit numeric codes", () => {
    for (let i = 0; i < 200; i++) expect(generateCode()).toMatch(/^\d{6}$/);
  });
  it("hashes deterministically, per email, and never stores plaintext", () => {
    const h = hashCode("A@x.edu", "123456");
    expect(h).toBe(hashCode("a@x.edu", "123456"));
    expect(h).not.toContain("123456");
    expect(h).not.toBe(hashCode("b@x.edu", "123456"));
    expect(h).not.toBe(hashCode("a@x.edu", "123457"));
  });
  it("compares hashes safely", () => {
    const h = hashCode("a@x.edu", "000000");
    expect(hashesEqual(h, h)).toBe(true);
    expect(hashesEqual(h, hashCode("a@x.edu", "000001"))).toBe(false);
    expect(hashesEqual(h, "abcd")).toBe(false);
  });
  it("detects expiry", () => {
    const now = new Date("2026-01-01T10:00:00Z");
    expect(isExpired(new Date("2026-01-01T09:59:59Z"), now)).toBe(true);
    expect(isExpired(new Date("2026-01-01T10:00:00Z"), now)).toBe(true);
    expect(isExpired(new Date("2026-01-01T10:00:01Z"), now)).toBe(false);
  });
});
