import { Button } from "@workforce/ui";

/**
 * Landing hero skeleton (Stage 0). Stage 1 fills in the full landing
 * structure from the plan: problem, how it works, two ways to hire, trust,
 * pricing, questions and the final call, in English, Gujarati and Hindi.
 */
export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col items-center justify-center gap-10 px-6 text-center">
      <p className="text-sm font-medium uppercase tracking-widest text-brand">
        Workforce · Ahmedabad pilot
      </p>
      <h1 className="text-balance text-4xl font-bold leading-tight sm:text-5xl">
        Work when you want. Hire when you need.
      </h1>
      <p className="max-w-xl text-lg text-ink-muted">
        Verified people for events, hotels, catering and shops. Flexible shifts, clear pay, on
        time.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row">
        <a href="/sign-in">
          <Button variant="action" size="lg">
            I need staff
          </Button>
        </a>
        <a href="/work">
          <Button variant="outline" size="lg">
            I want work
          </Button>
        </a>
      </div>
    </main>
  );
}
