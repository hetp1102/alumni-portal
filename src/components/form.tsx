"use client";

import { createContext, startTransition, useActionState, useContext, useEffect, useId, useRef } from "react";
import type { ActionState } from "@/lib/action";
import { Button, type ButtonProps } from "@/components/ui/button";
import { cn } from "@/lib/cn";

const FormCtx = createContext<{ state: ActionState; pending: boolean }>({ state: null, pending: false });

type Props = {
  action: (prev: ActionState, formData: FormData) => Promise<ActionState>;
  children?: React.ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  hidden?: Record<string, string>;
  className?: string;
  buttonVariant?: ButtonProps["variant"];
  buttonSize?: ButtonProps["size"];
  resetOnSuccess?: boolean;
};

/**
 * Wraps a server action: shows pending, error and success states, keeps typed values when validation
 * fails (the submit is intercepted so React does not reset the form) and links errors to fields.
 */
export function ActionForm({ action, children, submitLabel, pendingLabel = "Working…", hidden, className, buttonVariant, buttonSize, resetOnSuccess }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <FormCtx.Provider value={{ state, pending }}>
      <form
        ref={ref}
        className={cn("space-y-4", className)}
        onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          startTransition(() => formAction(fd));
        }}
      >
        {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        {children}
        <div aria-live="polite" className="space-y-1">
          {state?.error && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-900">
              {state.error}
            </p>
          )}
          {state?.ok && state.message && (
            <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-900">
              {state.message}
            </p>
          )}
        </div>
        <Button type="submit" disabled={pending} variant={buttonVariant} size={buttonSize}>
          {pending ? pendingLabel : submitLabel}
        </Button>
      </form>
    </FormCtx.Provider>
  );
}

const control =
  "block w-full rounded-md border border-slate-400 bg-white px-3 py-2 text-base text-slate-900 placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-700 disabled:opacity-60 aria-[invalid=true]:border-red-700";

type FieldProps = {
  name: string;
  label: string;
  as?: "input" | "textarea" | "select";
  type?: string;
  defaultValue?: string | number | null;
  required?: boolean;
  hint?: string;
  placeholder?: string;
  autoComplete?: string;
  maxLength?: number;
  min?: string | number;
  max?: string | number;
  rows?: number;
  options?: { value: string; label: string }[];
  className?: string;
};

export function Field({ name, label, as = "input", type = "text", defaultValue, required, hint, options, rows = 4, className, min, max, ...rest }: FieldProps) {
  const { state } = useContext(FormCtx);
  const id = useId();
  const error = state?.fieldErrors?.[name]?.[0];
  const describedBy = [error ? `${id}-error` : "", hint ? `${id}-hint` : ""].filter(Boolean).join(" ") || undefined;
  const common = { id, name, required, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy, className: control, defaultValue: defaultValue ?? undefined };

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-slate-900">
        {label}
        {required && <span className="text-red-800"> *</span>}
      </label>
      {as === "textarea" ? (
        <textarea rows={rows} {...common} {...rest} />
      ) : as === "select" ? (
        <select {...common}>
          {options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input type={type} min={min} max={max} {...common} {...rest} />
      )}
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-xs text-slate-600">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  );
}
