"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { DashboardShell } from "@workforce/ui";
import { OpsSignOut } from "../ops/ops-sign-out";
import { RequireArea } from "@/components/require-area";

const BUSINESS_NAV = [
  { label: "Shifts & Applicants", href: "/business" },
  { label: "Managed Staffing", href: "/business/staffing" },
  { label: "Bills & Invoices", href: "/business/bills" },
];

export default function BusinessLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <RequireArea area="business">
    <DashboardShell
      brandTitle="Workforce"
      brandSubtitle="Business Portal"
      brandHref="/business"
      navItems={BUSINESS_NAV.map((item) => ({
        ...item,
        active:
          item.href === "/business"
            ? pathname === "/business"
            : pathname.startsWith(item.href),
      }))}
      headerRight={<OpsSignOut />}
    >
      {children}
    </DashboardShell>
    </RequireArea>
  );
}
