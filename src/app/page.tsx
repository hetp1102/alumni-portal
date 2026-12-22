import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { buttonVariants } from "@/components/ui/button";

export default async function Home() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">Get a referral from someone who sat where you sit.</h1>
      <p className="mt-5 max-w-xl text-lg text-slate-700">
        Book a mock interview with a verified alumnus from your college, then ask them for a referral. Every step is tracked, so nothing gets lost in a DM.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/login" className={buttonVariants()}>
          Sign in with email
        </Link>
      </div>
      <dl className="mt-14 grid gap-6 text-sm text-slate-700 sm:grid-cols-3">
        <div>
          <dt className="font-semibold text-slate-900">Verified alumni</dt>
          <dd className="mt-1">Alumni confirm a college email and are approved by an admin before they appear.</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-900">Booked, not chased</dt>
          <dd className="mt-1">Pick an open slot, get a calendar invite and reminders before the session.</dd>
        </div>
        <div>
          <dt className="font-semibold text-slate-900">A referral you can follow</dt>
          <dd className="mt-1">See exactly where each request stands, from applied to hired.</dd>
        </div>
      </dl>
    </main>
  );
}
