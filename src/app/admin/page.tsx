import type { Metadata } from "next";
import { redirect } from "next/navigation";
import AdminDashboardClient from "@/components/admin/AdminDashboardClient";
import { getAdminSession } from "@/lib/admin-auth";
import { queryLeads, queryRfqs } from "@/lib/admin-records";
import { isDatabaseConfigured } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Dashboard | Greenstar Suppliers",
  robots: { index: false, follow: false },
};

export default async function AdminPage() {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }

  const dbConfigured = isDatabaseConfigured();
  let initialLeads = null;
  let initialRfqs = null;

  if (dbConfigured) {
    try {
      [initialLeads, initialRfqs] = await Promise.all([
        queryLeads({ page: 1, pageSize: 15 }),
        queryRfqs({ page: 1, pageSize: 15 }),
      ]);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Database unavailable";
      console.error(`[/admin] Initial dashboard load failed: ${msg}`);
    }
  }

  return (
    <AdminDashboardClient
      dbConfigured={dbConfigured}
      initialLeads={initialLeads}
      initialRfqs={initialRfqs}
    />
  );
}
