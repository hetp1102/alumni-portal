import { ActionForm, Field } from "@/components/form";
import { requestOtpAction } from "./actions";

export const metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <>
      <h1 className="text-xl font-semibold">Sign in</h1>
      <p className="mt-1 text-sm text-slate-600">Enter your email and we will send a 6-digit code. No password needed.</p>
      <ActionForm action={requestOtpAction} submitLabel="Send code" pendingLabel="Sending…" className="mt-5">
        <Field name="email" type="email" label="Email address" required autoComplete="email" placeholder="you@college.edu" />
      </ActionForm>
    </>
  );
}
