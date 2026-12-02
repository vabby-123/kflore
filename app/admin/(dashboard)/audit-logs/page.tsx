import { redirect } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { auditLogs, users } from "@/lib/db/schema";
import Link from "next/link";
import { DataTable } from "@/components/admin/data-table";
import { formatDateTimeMYT } from "@/lib/admin/time";
import { orderRef } from "@/lib/admin/orders";

export const dynamic = "force-dynamic";

export default async function AdminAuditLogsPage() {
  const session = await auth();
  if (session?.user?.role !== "ADMIN") redirect("/admin");

  const rows = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entity: auditLogs.entity,
      entityId: auditLogs.entityId,
      details: auditLogs.details,
      createdAt: auditLogs.createdAt,
      userName: users.name,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(200);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-serif-display text-2xl text-soft-black">Activity Log</h1>
      <p className="max-w-2xl text-sm text-taupe">
        Who changed what, and when: products, orders, payments, website content and admin users. The latest 200 actions.
      </p>

      <DataTable
        rows={rows}
        emptyMessage="No activity recorded yet."
        columns={[
          { header: "When", render: (r) => formatDateTimeMYT(r.createdAt) },
          { header: "User", render: (r) => r.userName || "System" },
          { header: "Action", render: (r) => r.action },
          {
            header: "Entity",
            render: (r) =>
              r.entity === "order" && r.entityId ? (
                <Link href={`/admin/payments/${r.entityId}`} className="focus-ring text-burgundy underline underline-offset-4">
                  order #{orderRef(r.entityId)}
                </Link>
              ) : (
                r.entity
              ),
          },
          { header: "Details", render: (r) => r.details || "—" },
        ]}
      />
    </div>
  );
}
