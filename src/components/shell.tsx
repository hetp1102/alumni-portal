import Link from "next/link";
import type { User } from "@prisma/client";
import { prisma } from "@/lib/db";
import { signOutAction } from "@/lib/sign-out";
import { NotificationBell } from "@/components/notification-bell";
import { Button } from "@/components/ui/button";

export type NavItem = { href: string; label: string };

export async function AppShell({ user, nav, children }: { user: User; nav: NavItem[]; children: React.ReactNode }) {
  const unread = await prisma.notification.count({ where: { userId: user.id, readAt: null } });
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-slate-300 bg-white">
        <div className="mx-auto flex max-w-5xl items-center gap-2 px-4">
          <Link href="/dashboard" className="shrink-0 py-3 text-base font-semibold text-indigo-800">
            Alumni Portal
          </Link>
          <nav aria-label="Main" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="whitespace-nowrap rounded-md px-3 py-3 text-sm font-medium text-slate-800 hover:bg-slate-100">
                {item.label}
              </Link>
            ))}
          </nav>
          <NotificationBell initialUnread={unread} />
          <form action={signOutAction}>
            <Button type="submit" variant="ghost" size="sm">
              Sign out
            </Button>
          </form>
        </div>
      </header>
      <main id="main" className="mx-auto max-w-5xl px-4 py-6">
        {children}
      </main>
    </div>
  );
}
