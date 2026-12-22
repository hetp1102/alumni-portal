import { requireActive } from "@/lib/authz";
import { AppShell, type NavItem } from "@/components/shell";

const STUDENT_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/alumni", label: "Find alumni" },
  { href: "/sessions", label: "Sessions" },
  { href: "/jobs", label: "Jobs" },
  { href: "/referrals", label: "Referrals" },
  { href: "/profile", label: "Profile" },
];

const ALUMNI_NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/availability", label: "Availability" },
  { href: "/sessions", label: "Sessions" },
  { href: "/jobs", label: "Jobs" },
  { href: "/referrals", label: "Referrals" },
  { href: "/profile", label: "Profile" },
];

const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Analytics" },
  { href: "/admin/verifications", label: "Verifications" },
  { href: "/admin/jobs", label: "Job posts" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/notifications", label: "Notifications" },
];

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireActive("STUDENT", "ALUMNI", "ADMIN");
  return <AppShell user={user} nav={user.role === "ADMIN" ? ADMIN_NAV : user.role === "ALUMNI" ? ALUMNI_NAV : STUDENT_NAV}>{children}</AppShell>;
}
