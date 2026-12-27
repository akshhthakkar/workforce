"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { DashboardShell } from "@workforce/ui";
import { OpsSignOut } from "./ops-sign-out";

const OPS_NAV = [
  { label: "Overview", href: "/ops" },
  { label: "Today", href: "/ops/today" },
  { label: "Workers", href: "/ops/workers" },
  { label: "Staffing", href: "/ops/staffing" },
  { label: "Pilot log", href: "/ops/pilot-log" },
  { label: "Businesses", href: "/ops/businesses" },
];

export function OpsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <DashboardShell
      brandTitle="Workforce"
      brandSubtitle="Ops Console"
      brandHref="/ops"
      navItems={OPS_NAV.map((item) => ({
        ...item,
        active:
          item.href === "/ops"
            ? pathname === "/ops"
            : pathname.startsWith(item.href),
      }))}
      headerRight={<OpsSignOut />}
    >
      {children}
    </DashboardShell>
  );
}
