"use client";

import { useState } from "react";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminPasswordGate } from "@/components/admin/AdminPasswordGate";

export interface AdminSecurityWarnings {
  weakPassword: boolean;
  missingSessionSecret: boolean;
}

interface AdminConsoleProps {
  initialConfigured: boolean;
  initialAuthenticated: boolean;
  initialSecurityWarnings?: AdminSecurityWarnings;
}

const DEFAULT_WARNINGS: AdminSecurityWarnings = {
  weakPassword: false,
  missingSessionSecret: false,
};

export function AdminConsole({
  initialConfigured,
  initialAuthenticated,
  initialSecurityWarnings,
}: AdminConsoleProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [securityWarnings, setSecurityWarnings] = useState<AdminSecurityWarnings>(
    initialSecurityWarnings ?? DEFAULT_WARNINGS,
  );

  if (!authenticated) {
    return (
      <AdminPasswordGate
        configured={initialConfigured}
        onAuthenticated={(warnings) => {
          setSecurityWarnings(warnings ?? DEFAULT_WARNINGS);
          setAuthenticated(true);
        }}
      />
    );
  }

  return (
    <AdminDashboard
      initialSecurityWarnings={securityWarnings}
      onSignedOut={() => setAuthenticated(false)}
    />
  );
}
