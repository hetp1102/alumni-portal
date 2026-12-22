import type { Prisma } from "@prisma/client";

type Db = Pick<Prisma.TransactionClient, "notification" | "user">;

export async function notify(
  db: Pick<Prisma.TransactionClient, "notification">,
  n: { userId: string; type: string; title: string; body?: string; href?: string },
) {
  await db.notification.create({ data: n });
}

export async function notifyAdmins(db: Db, n: { type: string; title: string; body?: string; href?: string }) {
  const admins = await db.user.findMany({ where: { role: "ADMIN", status: "ACTIVE", deletedAt: null }, select: { id: true } });
  if (admins.length === 0) return;
  await db.notification.createMany({ data: admins.map((a) => ({ userId: a.id, ...n })) });
}
