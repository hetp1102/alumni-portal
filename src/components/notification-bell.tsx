"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";

export function NotificationBell({ initialUnread }: { initialUnread: number }) {
  const [unread, setUnread] = useState(initialUnread);
  const [latest, setLatest] = useState<string | null>(null);

  useEffect(() => {
    // Server-sent events; the browser reconnects automatically and resumes from the last event id.
    const source = new EventSource("/api/notifications/stream");
    source.addEventListener("notification", (e) => {
      try {
        const data = JSON.parse((e as MessageEvent<string>).data) as { title: string };
        setUnread((n) => n + 1);
        setLatest(data.title);
      } catch {
        /* ignore malformed event */
      }
    });
    return () => source.close();
  }, []);

  return (
    <Link href="/notifications" className="relative inline-flex min-h-11 min-w-11 items-center justify-center rounded-md hover:bg-slate-200" aria-label={`Notifications, ${unread} unread`}>
      <Bell className="h-5 w-5" aria-hidden />
      {unread > 0 && (
        <span className="absolute right-1 top-1 min-w-5 rounded-full bg-red-700 px-1 text-center text-xs font-semibold text-white">{unread > 99 ? "99+" : unread}</span>
      )}
      <span className="sr-only" role="status" aria-live="polite">
        {latest ? `New notification: ${latest}` : ""}
      </span>
    </Link>
  );
}
