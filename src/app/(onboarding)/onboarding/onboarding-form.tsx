"use client";

import { useState } from "react";
import { ActionForm, Field } from "@/components/form";
import type { ActionState } from "@/lib/action";

type Props = { action: (prev: ActionState, fd: FormData) => Promise<ActionState>; alumniDomains: string[] };

export function OnboardingForm({ action, alumniDomains }: Props) {
  const [role, setRole] = useState<"STUDENT" | "ALUMNI">("STUDENT");
  const timezone = typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : "UTC";

  return (
    <ActionForm action={action} submitLabel={role === "ALUMNI" ? "Submit for approval" : "Create my account"} pendingLabel="Saving…" hidden={{ timezone }}>
      <fieldset>
        <legend className="mb-2 text-sm font-medium">I am a</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {(["STUDENT", "ALUMNI"] as const).map((r) => (
            <label key={r} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-slate-400 bg-white px-3 py-2 has-[:checked]:border-indigo-700 has-[:checked]:bg-indigo-50">
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="h-4 w-4 accent-indigo-700" />
              <span className="text-sm font-medium">{r === "STUDENT" ? "Current student" : "Alumnus"}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <Field name="name" label="Full name" required autoComplete="name" />

      {role === "ALUMNI" && (
        <>
          <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Alumni sign in with a college address{alumniDomains.length ? ` (${alumniDomains.map((d) => `@${d}`).join(", ")})` : ""} and are approved by an admin before they appear to students.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field name="batchYear" label="Batch (graduation year)" type="number" min={1950} max={new Date().getFullYear()} required />
            <Field name="department" label="Department" required />
            <Field name="company" label="Current company" required />
            <Field name="jobTitle" label="Current role" required />
          </div>
          <Field name="linkedinUrl" label="LinkedIn URL (optional)" type="url" placeholder="https://www.linkedin.com/in/…" />
        </>
      )}
    </ActionForm>
  );
}
