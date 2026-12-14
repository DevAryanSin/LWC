"use client";

import { useState } from "react";
import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { AdminPasswordGate } from "@/components/admin/AdminPasswordGate";

interface AdminConsoleProps {
  initialAuthenticated: boolean;
  initialUsingDefaultPassword: boolean;
}

export function AdminConsole({
  initialAuthenticated,
  initialUsingDefaultPassword,
}: AdminConsoleProps) {
  const [authenticated, setAuthenticated] = useState(initialAuthenticated);
  const [usingDefaultPassword, setUsingDefaultPassword] = useState(initialUsingDefaultPassword);

  if (!authenticated) {
    return (
      <AdminPasswordGate
        onAuthenticated={(isDefault) => {
          setUsingDefaultPassword(isDefault);
          setAuthenticated(true);
        }}
      />
    );
  }

  return (
    <AdminDashboard
      initialUsingDefaultPassword={usingDefaultPassword}
      onSignedOut={() => setAuthenticated(false)}
    />
  );
}
