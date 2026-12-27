import { buttonVariants } from "@workforce/ui";

/**
 * The full landing page per the plan's structure table (plan v2):
 * hero → problem → how it works → two ways to hire → who it's for → trust →
 * pricing → questions → final call. Brand: deep indigo #1E2A78, marigold
 * #FFB000, warm off-white #FAF8F3.
 */

const HOW_IT_WORKS_BUSINESS = [
  { step: "1", title: "Post the job", text: "Tell us who you need, when and where. Takes two minutes." },
  { step: "2", title: "Review applicants", text: "Verified workers apply. You pick who joins the roster." },
  { step: "3", title: "They show up", text: "Workers check in with a code. You confirm attendance. We handle the rest." },
];

const HOW_IT_WORKS_WORKER = [
  { step: "1", title: "Browse jobs", text: "See shifts near you with clear pay — no sign-in needed." },
  { step: "2", title: "Book or apply", text: "Create a profile in a minute. Our team calls to verify your phone." },
  { step: "3", title: "Work and get paid", text: "Check in, check out. Earnings arrive within 24 hours of approval." },
];

const FAQ_ITEMS = [
  {
    q: "When do workers get paid?",
    a: "After the shift is approved, earnings are credited within 24 hours. Businesses fund the shift before it starts, so the money is always there.",
  },
  {
    q: "What if a worker doesn't show up?",
    a: "The business marks it as a no-show. The worker isn't paid, and the slot opens for a backup worker. Repeat no-shows lose booking access.",
  },
  {
    q: "Is it safe?",
    a: "Every worker is 18+ and phone-verified. Every business is checked before listing. Incidents can be reported in-app and go straight to our team.",
  },
  {
    q: "What does it cost?",
    a: "Workers pay nothing. Businesses see the worker's pay and our service fee separately, before confirming.",
  },
  {
    q: "Who can join as a worker?",
    a: "Anyone 18 or older in the pilot area (Ahmedabad). You need a phone number — our team calls to verify it. No documents needed to start.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-surface font-sans text-ink">
      {/* ===== Hero ===== */}
      <section className="relative overflow-hidden bg-brand text-white">
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full bg-white/5" />
          <div className="absolute -left-24 bottom-0 h-64 w-64 rounded-full bg-action/10" />
          <div className="absolute right-1/4 top-1/3 h-32 w-32 rounded-full bg-white/3" />
        </div>
        <div className="relative mx-auto max-w-6xl px-6 pb-20 pt-16 sm:pb-28 sm:pt-24">
          <p className="mb-4 inline-block rounded-full bg-white/10 px-4 py-1 text-xs font-medium tracking-wide">
            Now piloting in Ahmedabad
          </p>
          <h1 className="max-w-2xl text-balance text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">
            Work when you want.
            <br />
            <span className="text-action">Hire when you need.</span>
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-white/80">
            Verified people for your events, hotels, catering and shops — and flexible paid
            work when you want it. Clear pay, on time.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <a
              href="/sign-in"
              className={buttonVariants({
                variant: "action",
                size: "lg",
                className: "shadow-lg shadow-black/20",
              })}
            >
              I need staff
            </a>
            <a
              href="/work"
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white",
              })}
            >
              I want work
            </a>
          </div>
          <p className="mt-4 text-xs text-white/50">
            No app download. No fees for workers. Businesses see the price before confirming.
          </p>
        </div>
      </section>

      {/* ===== The problem ===== */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-sm font-semibold uppercase tracking-widest text-brand/60">
            The problem
          </p>
          <h2 className="mt-3 text-balance text-3xl font-bold leading-snug sm:text-4xl">
            50 guests arriving. 3 helpers missing.
          </h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-muted">
            Every event, every hotel, every shop in Ahmedabad knows this feeling. Finding
            reliable people for a few days of work — without overpaying agencies or gambling
            on word of mouth — shouldn't be this hard. And for workers, finding honest,
            flexible paid work shouldn't depend on who you know.
          </p>
        </div>
      </section>

      {/* ===== How it works: two audience cards ===== */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-center text-3xl font-bold sm:text-4xl">How it works</h2>
          <div className="mt-12 grid gap-8 md:grid-cols-2">
            {/* Business card */}
            <div className="rounded-2xl border border-brand/10 bg-surface p-8">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand text-lg font-bold text-white">
                  B
                </div>
                <h3 className="text-xl font-bold">For businesses</h3>
              </div>
              <ol className="mt-6 flex flex-col gap-5">
                {HOW_IT_WORKS_BUSINESS.map((item) => (
                  <li key={item.step} className="flex gap-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-bold text-brand">
                      {item.step}
                    </span>
                    <div>
                      <p className="font-semibold">{item.title}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
            {/* Worker card */}
            <div className="rounded-2xl border border-brand/10 bg-surface p-8">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-action text-lg font-bold text-action-foreground">
                  W
                </div>
                <h3 className="text-xl font-bold">For workers</h3>
              </div>
              <ol className="mt-6 flex flex-col gap-5">
                {HOW_IT_WORKS_WORKER.map((item) => (
                  <li key={item.step} className="flex gap-4">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-action/15 text-sm font-bold text-action-foreground">
                      {item.step}
                    </span>
                    <div>
                      <p className="font-semibold">{item.title}</p>
                      <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Two ways to hire ===== */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">Two ways to hire</h2>
        <p className="mt-3 text-center text-ink-muted">Pick the level of help you need.</p>
        <div className="mt-10 grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border-2 border-brand/20 bg-white p-8 text-center">
            <p className="text-sm font-semibold uppercase tracking-wide text-brand">Self-service</p>
            <h3 className="mt-2 text-2xl font-bold">Choose your own team</h3>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              Post the job, review applicants, build your roster. You pick exactly who works
              each shift.
            </p>
            <a
              href="/sign-in"
              className={buttonVariants({ variant: "outline", className: "mt-6" })}
            >
              Post a job
            </a>
          </div>
          <div className="rounded-2xl border-2 border-action/50 bg-white p-8 text-center shadow-lg shadow-action/10">
            <p className="text-sm font-semibold uppercase tracking-wide text-action-foreground">
              Managed
            </p>
            <h3 className="mt-2 text-2xl font-bold">Let us handle it</h3>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              Tell us what you need. Our team finds, schedules and replaces the workers.
              You just confirm attendance.
            </p>
            <a
              href="/sign-in"
              className={buttonVariants({ variant: "action", className: "mt-6" })}
            >
              Arrange it for me
            </a>
          </div>
        </div>
      </section>

      {/* ===== Who it's for ===== */}
      <section className="bg-brand py-16 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-center text-3xl font-bold sm:text-4xl">Who it's for</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {["Weddings & Events", "Hotels", "Catering", "Retail Shops", "Warehouses"].map(
              (label) => (
                <div
                  key={label}
                  className="rounded-xl bg-white/10 p-5 text-center text-sm font-medium backdrop-blur-sm"
                >
                  {label}
                </div>
              ),
            )}
          </div>
          <p className="mt-8 text-center text-sm text-white/60">
            Starting with event ushers, banquet servers, stock assistants and retail sales
            assistants.
          </p>
        </div>
      </section>

      {/* ===== Trust ===== */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">Why trust Workforce</h2>
        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              title: "Verified people",
              text: "Every worker is 18+ and phone-verified by our team before their first shift.",
            },
            {
              title: "Clear pay",
              text: "The worker's pay and our service fee are shown separately. No hidden charges.",
            },
            {
              title: "Attendance records",
              text: "Check-in codes and supervisor approval create a record both sides can trust.",
            },
            {
              title: "Real support",
              text: "Disputes and safety concerns go to a real person on our team, same day.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-brand/10 bg-white p-6 text-center"
            >
              <div className="mx-auto mb-3 h-10 w-10 rounded-full bg-brand/10" aria-hidden="true" />
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===== Clear pricing ===== */}
      <section className="bg-white py-16">
        <div className="mx-auto max-w-4xl px-6">
          <h2 className="text-center text-3xl font-bold sm:text-4xl">Clear pricing</h2>
          <p className="mt-3 text-center text-ink-muted">
            You always see both numbers before confirming. No surprises.
          </p>
          <div className="mt-10 overflow-hidden rounded-2xl border border-brand/10">
            <div className="grid grid-cols-1 sm:grid-cols-3">
              <div className="bg-surface p-8 text-center">
                <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
                  Workers
                </p>
                <p className="mt-3 text-4xl font-bold text-brand">₹0</p>
                <p className="mt-2 text-sm text-ink-muted">Free to join. Free to book shifts.</p>
              </div>
              <div className="border-t border-brand/10 bg-surface p-8 text-center sm:border-l sm:border-t-0">
                <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
                  Worker pay
                </p>
                <p className="mt-3 text-4xl font-bold text-brand">₹120+</p>
                <p className="mt-2 text-sm text-ink-muted">
                  Per hour, set by the business. Paid within 24 hours.
                </p>
              </div>
              <div className="border-t border-brand/10 bg-surface p-8 text-center sm:border-l sm:border-t-0">
                <p className="text-sm font-semibold uppercase tracking-wide text-ink-muted">
                  Service fee
                </p>
                <p className="mt-3 text-4xl font-bold text-brand">20%</p>
                <p className="mt-2 text-sm text-ink-muted">
                  Of the worker's pay. Shown separately, never hidden.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Questions ===== */}
      <section className="mx-auto max-w-3xl px-6 py-16">
        <h2 className="text-center text-3xl font-bold sm:text-4xl">Questions</h2>
        <div className="mt-10 flex flex-col gap-4">
          {FAQ_ITEMS.map((item) => (
            <details
              key={item.q}
              className="group rounded-xl border border-brand/10 bg-white p-5 open:border-brand/30"
            >
              <summary className="cursor-pointer list-none font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-4">
                  {item.q}
                  <span className="text-xl text-brand/40 transition-transform group-open:rotate-45">
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ===== Final call ===== */}
      <section className="bg-brand py-20 text-white">
        <div className="mx-auto max-w-6xl px-6 text-center">
          <h2 className="text-balance text-3xl font-bold sm:text-4xl">
            Ready to fill your next shift?
          </h2>
          <p className="mt-4 max-w-xl text-lg text-white/80">
            Post a job in two minutes, or tell us what you need and we'll arrange everything.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="/sign-in"
              className={buttonVariants({
                variant: "action",
                size: "lg",
                className: "shadow-lg shadow-black/20",
              })}
            >
              I need staff
            </a>
            <a
              href="/work"
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className: "border-white/30 bg-transparent text-white hover:bg-white/10 hover:text-white",
              })}
            >
              I want work
            </a>
          </div>
          <a
            href="https://wa.me/919999999999?text=Hi%2C%20I%20want%20to%20know%20more%20about%20Workforce"
            className="mt-6 inline-block text-sm text-white/60 underline underline-offset-4 hover:text-white"
            target="_blank"
            rel="noopener noreferrer"
          >
            Or message us on WhatsApp
          </a>
        </div>
      </section>

      {/* ===== Footer ===== */}
      <footer className="border-t border-brand/10 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-sm text-ink-muted sm:flex-row">
          <p>© 2026 Workforce. Ahmedabad pilot.</p>
          <div className="flex gap-6">
            <a href="/sign-in" className="hover:text-brand">
              For businesses
            </a>
            <a href="/work" className="hover:text-brand">
              For workers
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
