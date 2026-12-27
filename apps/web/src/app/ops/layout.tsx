import type { ReactNode } from "react";
import { OpsSignOut } from "./ops-sign-out";

/** Ops console shell (staff only — the API guards every /ops route). */
export default function OpsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface">
      <header className="border-b border-brand/10 bg-white">
        <nav className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-4 text-sm font-medium">
            <span className="text-brand">Workforce · Ops</span>
            <a className="text-ink-muted hover:text-brand" href="/ops/today">
              Today
            </a>
            <a className="text-ink-muted hover:text-brand" href="/ops/workers">
              Workers
            </a>
            <a className="text-ink-muted hover:text-brand" href="/ops/staffing">
              Staffing
            </a>
            <a className="text-ink-muted hover:text-brand" href="/ops/pilot-log">
              Pilot log
            </a>
            <a className="text-ink-muted hover:text-brand" href="/ops/businesses">
              Businesses
            </a>
          </div>
          <OpsSignOut />
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">{children}</main>
    </div>
  );
}
