import Link from "next/link";
import { requireActive } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/time";
import { ActionForm } from "@/components/form";
import { EmptyState, PageHeader } from "@/components/empty-state";
import { markAllReadAction } from "./actions";

export const metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const user = await requireActive();
  const items = await prisma.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 50 });
  const unread = items.filter((n) => !n.readAt).length;

  return (
    <>
      <PageHeader title="Notifications" description="New items appear here live while the page is open.">
        {unread > 0 && <ActionForm action={markAllReadAction} submitLabel="Mark all as read" buttonVariant="outline" buttonSize="sm" />}
      </PageHeader>
      {items.length === 0 ? (
        <EmptyState title="Nothing yet" body="Bookings, referral updates and reminders will show up here." />
      ) : (
        <ul className="divide-y divide-slate-200 rounded-lg border border-slate-300 bg-white">
          {items.map((n) => (
            <li key={n.id} className={n.readAt ? "px-4 py-3" : "bg-indigo-50 px-4 py-3"}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-medium">{n.href ? <Link href={n.href} className="hover:underline">{n.title}</Link> : n.title}{!n.readAt && <span className="sr-only"> (unread)</span>}</p>
                <time dateTime={n.createdAt.toISOString()} className="text-xs text-slate-600">{formatDateTime(n.createdAt, user.timezone)}</time>
              </div>
              {n.body && <p className="mt-0.5 text-sm text-slate-700">{n.body}</p>}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
