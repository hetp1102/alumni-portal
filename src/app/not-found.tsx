import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 py-24 text-center">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="mt-2 text-slate-600">The page may have moved, or the link is out of date.</p>
      <Link href="/dashboard" className={buttonVariants({ className: "mt-6" })}>
        Go to dashboard
      </Link>
    </main>
  );
}
