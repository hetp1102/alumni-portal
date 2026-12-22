import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/authz";
import { prisma } from "@/lib/db";
import { signDownload } from "@/lib/storage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/resume                    -> the signed-in user's own current resume
 * GET /api/resume?application=<id>   -> the snapshot attached to a referral request
 * Authorises on the server, then redirects to a 60-second signed URL. Nothing is ever public.
 */
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user || user.status !== "ACTIVE") return new NextResponse("Unauthorized", { status: 401 });

  const applicationId = new URL(req.url).searchParams.get("application");
  let key: string | null | undefined;
  let name = "resume.pdf";

  if (applicationId) {
    const app = await prisma.referralApplication.findUnique({ where: { id: applicationId }, include: { jobPost: true } });
    if (!app) return new NextResponse("Not found", { status: 404 });
    const allowed = user.id === app.studentId || user.role === "ADMIN" || (user.role === "ALUMNI" && app.jobPost.alumniId === user.id);
    if (!allowed) return new NextResponse("Not found", { status: 404 });
    key = app.resumeSnapshotKey;
    name = app.resumeSnapshotName;
  } else {
    const profile = await prisma.profile.findUnique({ where: { userId: user.id } });
    key = profile?.resumeKey;
    name = profile?.resumeName ?? name;
  }
  if (!key) return new NextResponse("Not found", { status: 404 });

  try {
    const url = await signDownload(key, name);
    const res = NextResponse.redirect(url, 302);
    res.headers.set("Cache-Control", "no-store");
    return res;
  } catch {
    return new NextResponse("File storage is unavailable", { status: 503 });
  }
}
