import type { ReactNode } from "react";

const POINTS = [
  "Pay per hour is shown before you book.",
  "Check in at the venue with a 6-digit code.",
  "Free for workers, with no app to download.",
];

/** Phone: the form alone. Desktop: a brand panel beside it. */
export function AuthFrame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh border-t-8 border-action bg-surface lg:grid lg:grid-cols-2 lg:border-t-0">
      <aside className="hidden flex-col justify-between bg-action p-12 text-action-foreground lg:flex">
        <a href="/work" className="text-lg font-bold">
          Workforce Jobs, for workers
        </a>
        <div>
          <p className="max-w-md text-balance text-5xl font-bold leading-[1.1] tracking-tight">
            Pick a shift. Show up. Get paid.
          </p>
          <ul className="mt-8 max-w-md divide-y divide-dashed divide-action-foreground/30 border-y border-dashed border-action-foreground/30">
            {POINTS.map((point) => (
              <li key={point} className="py-3.5">
                {point}
              </li>
            ))}
          </ul>
        </div>
        <a href="/work/jobs" className="text-sm font-semibold underline underline-offset-4">
          Look at open shifts first
        </a>
      </aside>
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
        {children}
      </main>
    </div>
  );
}
