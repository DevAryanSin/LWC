import { AdminConsole } from "@/components/admin/AdminConsole";
import { isAdminAuthenticated, isUsingDefaultAdminPassword } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const authenticated = await isAdminAuthenticated();
  const usingDefaultPassword = authenticated ? isUsingDefaultAdminPassword() : false;

  return (
    <AdminConsole
      initialAuthenticated={authenticated}
      initialUsingDefaultPassword={usingDefaultPassword}
    />
  );
}
