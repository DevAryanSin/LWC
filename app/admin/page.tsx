import { AdminConsole } from "@/components/admin/AdminConsole";
import {
  getAdminSecurityWarnings,
  isAdminAuthConfigured,
  isAdminAuthenticated,
} from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const configured = isAdminAuthConfigured();
  const authenticated = configured ? await isAdminAuthenticated() : false;
  const securityWarnings = authenticated ? getAdminSecurityWarnings() : undefined;

  return (
    <AdminConsole
      initialConfigured={configured}
      initialAuthenticated={authenticated}
      initialSecurityWarnings={securityWarnings}
    />
  );
}
