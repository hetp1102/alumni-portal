import { requireActive } from "@/lib/authz";
import { AppShell } from "@/components/shell";

const NAV = [
  { href: "/admin", label: "Analytics" },
  { href: "/admin/verifications", label: "Verifications" },
  { href: "/admin/jobs", label: "Job posts" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/notifications", label: "Notifications" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActive("ADMIN");
  return <AppShell user={user} nav={NAV}>{children}</AppShell>;
}
