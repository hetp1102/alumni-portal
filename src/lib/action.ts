import type { ZodError } from "zod";

export type ActionState = {
  ok: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
} | null;

export function fail(error: string, fieldErrors?: Record<string, string[] | undefined>): ActionState {
  return { ok: false, error, fieldErrors };
}

export function zodFail(err: ZodError): ActionState {
  return fail("Please check the highlighted fields.", err.flatten().fieldErrors);
}

export function success(message?: string): ActionState {
  return { ok: true, message };
}

/** Plain string entries of a FormData, ready for Zod. */
export function formToObject(fd: FormData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") out[k] = v;
  return out;
}
