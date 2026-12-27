import type { ReactNode } from "react";
import { OpsShell } from "./ops-shell";

/** Ops console shell (staff only — the API guards every /ops route). */
export default function OpsLayout({ children }: { children: ReactNode }) {
  return <OpsShell>{children}</OpsShell>;
}
