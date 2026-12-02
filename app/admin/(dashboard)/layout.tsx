import { redirect } from "next/navigation";
import { and, count, eq, gte, lt, ne } from "drizzle-orm";
import { auth } from "@/auth";
import { db } from "@/lib/db";
import { enquiries, orders } from "@/lib/db/schema";
import { AdminSidebar, AdminMobileNav, type SidebarCounts } from "@/components/admin/admin-sidebar";
import { AdminHeader } from "@/components/admin/admin-header";
import { addDays, deliveryDateValue, todayMYT } from "@/lib/admin/time";

/** Small numbers next to menu items, so work waiting for the team is visible from every admin page. */
async function getCounts(): Promise<SidebarCounts> {
  const today = todayMYT();
  try {
    const [[toConfirm], [newOrders], [newEnquiries], [deliveriesToday]] = await Promise.all([
      db
        .select({ n: count() })
        .from(orders)
        .where(and(eq(orders.paymentStatus, "PENDING"), ne(orders.paymentProvider, "billplz"), ne(orders.status, "CANCELLED"))),
      db.select({ n: count() }).from(orders).where(eq(orders.status, "NEW")),
      db.select({ n: count() }).from(enquiries).where(eq(enquiries.status, "NEW")),
      db
        .select({ n: count() })
        .from(orders)
        .where(
          and(
            gte(orders.deliveryDate, deliveryDateValue(today)),
            lt(orders.deliveryDate, deliveryDateValue(addDays(today, 1))),
            ne(orders.status, "CANCELLED")
          )
        ),
    ]);
    return { toConfirm: toConfirm.n, newOrders: newOrders.n, newEnquiries: newEnquiries.n, deliveriesToday: deliveriesToday.n };
  } catch (err) {
    console.error("[admin] couldn't load menu counts", err);
    return { toConfirm: 0, newOrders: 0, newEnquiries: 0, deliveriesToday: 0 };
  }
}

export default async function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user) redirect("/admin/login");
  const counts = await getCounts();

  return (
    <div className="flex min-h-screen bg-[#f4f2ee] font-sans">
      <AdminSidebar role={session.user.role} counts={counts} />
      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          name={session.user.name || session.user.email || "Admin"}
          role={session.user.role}
          mobileNav={<AdminMobileNav role={session.user.role} counts={counts} />}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
