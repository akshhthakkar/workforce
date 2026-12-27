/**
 * Worker PWA shell (Stage 0). Stage 1 replaces this with sign-in and the job
 * feed; the bottom navigation mirrors the planned tabs: Jobs · My shifts ·
 * Money (profile sits behind the photo).
 */
export default function WorkerHomePage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 pb-24 pt-10">
      <header>
        <h1 className="text-2xl font-bold">Workforce Jobs</h1>
        <p className="mt-1 text-ink-muted">Flexible paid shifts near you.</p>
      </header>

      <section
        aria-labelledby="stage-one-preview"
        className="mt-8 rounded-xl border border-brand/15 bg-white p-4"
      >
        <h2 id="stage-one-preview" className="font-semibold text-brand">
          Stage 1 preview
        </h2>
        <p className="mt-2 text-sm text-ink-muted">
          Sign-in, the job feed and applications arrive with the pilot toolkit. This shell verifies
          the app, PWA manifest and service worker build.
        </p>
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
