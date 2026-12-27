import type { ReactNode } from "react";
import { RequireArea } from "@/components/require-area";
import { OpsShell } from "./ops-shell";

/** Ops console shell (staff only — the API guards every /ops route). */
export default function OpsLayout({ children }: { children: ReactNode }) {
  return (
    <RequireArea area="ops">
      <OpsShell>{children}</OpsShell>
    </RequireArea>
  );
}
