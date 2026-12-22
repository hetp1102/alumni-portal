import Link from "next/link";
import { ActionForm, Field } from "@/components/form";
import { verifyOtpAction } from "../actions";

export const metadata = { title: "Enter code" };

export default async function VerifyPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email = "" } = await searchParams;
  return (
    <>
      <h1 className="text-xl font-semibold">Check your email</h1>
      <p className="mt-1 text-sm text-slate-600">
        If <strong>{email || "that address"}</strong> can sign in, a 6-digit code is on its way. It expires in 10 minutes.
      </p>
      <ActionForm action={verifyOtpAction} submitLabel="Sign in" pendingLabel="Checking…" hidden={{ email }} className="mt-5">
        <Field name="code" label="6-digit code" required autoComplete="one-time-code" maxLength={6} placeholder="123456" />
      </ActionForm>
      <p className="mt-4 text-sm">
        <Link href="/login" className="text-indigo-800 underline">
          Use a different email or request a new code
        </Link>
      </p>
    </>
  );
}
