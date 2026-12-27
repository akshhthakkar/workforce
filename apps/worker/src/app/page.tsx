/**
 * Worker PWA shell + Stage 1 sign-in entry. The bottom navigation mirrors the
 * planned tabs: Jobs · My shifts · Money (profile sits behind the photo).
 */
export default function WorkerHomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-24 pt-10">
      <header>
        <h1 className="text-2xl font-bold">Workforce Jobs</h1>
        <p className="mt-1 text-ink-muted">Flexible paid shifts near you.</p>
      </header>

      <section className="mt-8 rounded-xl border border-brand/15 bg-white p-4">
        <h2 className="font-semibold text-brand">Get started</h2>
        <p className="mt-2 text-sm text-ink-muted">
          Sign in with an email code and create your work profile in a minute. Our team calls to
          verify your phone before your first shift.
        </p>
        <a href="/work/sign-in" className="mt-4 inline-block">
          <span className="inline-flex h-11 items-center rounded-lg bg-brand px-5 text-base font-medium text-white transition-colors hover:bg-brand/90">
            Sign in
          </span>
        </a>
      </section>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 mx-auto flex w-full max-w-md justify-around border-t border-brand/10 bg-white py-3"
      >
        <span className="text-sm font-medium text-brand">Jobs</span>
        <span className="text-sm text-ink-muted">My shifts</span>
        <span className="text-sm text-ink-muted">Money</span>
      </nav>
    </main>
  );
}
