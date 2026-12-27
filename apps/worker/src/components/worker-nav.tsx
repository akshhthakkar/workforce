"use client";

export type WorkerTab = "jobs" | "shifts" | "money";

const TABS: Array<{ key: WorkerTab; label: string; href: string }> = [
  { key: "jobs", label: "Jobs", href: "/work/jobs" },
  { key: "shifts", label: "My shifts", href: "/work/shifts" },
  { key: "money", label: "Money", href: "/work/money" },
];

export function WorkerHeader({ title, backHref }: { title: string; backHref?: string }) {
  return (
    <header className="sticky top-0 z-20 border-b border-stroke bg-card/90 backdrop-blur-sm">
      <div className="mx-auto flex h-14 w-full max-w-md items-center justify-between gap-3 px-4 md:max-w-5xl md:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          {backHref ? (
            <a
              href={backHref}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-stroke bg-card text-sm text-ink hover:bg-surface"
              aria-label="Back"
            >
              ←
            </a>
          ) : (
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand text-xs font-bold text-white">
              W
            </span>
          )}
          <span className="text-sm font-bold tracking-tight text-ink">{title}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {/* Wider screens have room for the tabs up here. */}
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {TABS.map((tab) => (
              <a key={tab.key} href={tab.href} className="rounded-lg px-3 py-2 text-sm font-semibold text-ink-muted transition-colors hover:bg-surface hover:text-ink">
                {tab.label}
              </a>
            ))}
          </nav>
          <a href="/work/account" className="inline-flex h-10 items-center rounded-lg px-2 text-sm font-medium text-brand hover:underline">
            Account
          </a>
        </div>
      </div>
    </header>
  );
}

export function WorkerBottomNav({ active }: { active?: WorkerTab }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 flex w-full justify-around border-t border-stroke bg-card/95 px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur-sm md:hidden"
    >
      {TABS.map((tab) => {
        const isActive = tab.key === active;
        return (
          <a
            key={tab.key}
            href={tab.href}
            className={`flex min-h-11 min-w-20 flex-col items-center justify-center rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
              isActive
                ? "bg-brand-soft text-brand"
                : "text-ink-muted hover:bg-surface hover:text-ink"
            }`}
          >
            {tab.label}
          </a>
        );
      })}
    </nav>
  );
}
