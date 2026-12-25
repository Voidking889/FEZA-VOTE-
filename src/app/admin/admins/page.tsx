import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-auth";
import AdminManagementPanel from "./admin-management-panel";

export const dynamic = "force-dynamic";

export default async function AdminsPage() {
  const requestHeaders = await headers();
  const session = await getAdminSession(new Request("https://feza-vote.internal/admin/admins", { headers: requestHeaders }));
  if (!session) redirect("/admin/login");
  if (session.role !== "super_admin") redirect("/admin");
  return <AdminManagementPanel />;
}
