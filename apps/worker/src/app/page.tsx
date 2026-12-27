import { Badge, buttonVariants, Card, CardContent } from "@workforce/ui";
import { WorkerBottomNav, WorkerHeader } from "@/components/worker-nav";

/**
 * Worker PWA shell + Stage 1 sign-in entry.
 */
export default function WorkerHomePage() {
  return (
    <div className="min-h-dvh bg-surface pb-24">
      <WorkerHeader title="Workforce Jobs" />

      <main className="mx-auto w-full max-w-md space-y-5 px-4 pt-6">
        <div className="rounded-2xl bg-brand p-5 text-white shadow-sm">
          <Badge variant="action">Ahmedabad Pilot</Badge>
          <h1 className="mt-3 text-2xl font-bold tracking-tight">
            Flexible paid shifts near you
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-white/80">
            Clear hourly pay, verified businesses, and payouts within 24 hours of attendance
            confirmation.
          </p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <a href="/work/jobs" className={buttonVariants({ variant: "action", size: "md" })}>
              Browse jobs
            </a>
            <a
              href="/work/sign-in"
              className={buttonVariants({
                variant: "outline",
                size: "md",
                className: "border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white",
              })}
            >
              Sign in
            </a>
          </div>
        </div>

        <Card>
          <CardContent className="space-y-3">
            <p className="text-sm font-semibold text-ink">How it works</p>
            <ol className="space-y-2.5 text-sm text-ink-muted">
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">
                  1
                </span>
                <span>Browse open shifts without signing in.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">
                  2
                </span>
                <span>Create your profile in a minute — our team calls to verify your phone.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-xs font-bold text-brand">
                  3
                </span>
                <span>Check in with a code and get paid on time.</span>
              </li>
            </ol>
          </CardContent>
        </Card>
      </main>

      <WorkerBottomNav active="jobs" />
    </div>
  );
}
