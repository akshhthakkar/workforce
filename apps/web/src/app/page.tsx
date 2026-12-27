import { Badge, buttonVariants } from "@workforce/ui";

const HOW_IT_WORKS_BUSINESS = [
  {
    step: "01",
    title: "Post the shift",
    text: "Set venue, timing, headcount, and hourly pay in two minutes.",
  },
  {
    step: "02",
    title: "Pick your roster",
    text: "Phone-verified workers apply or instant-book. You see who is confirmed.",
  },
  {
    step: "03",
    title: "Verify with a code",
    text: "Workers check in using your 6-digit shift code. Approve attendance, we handle payout.",
  },
];

const HOW_IT_WORKS_WORKER = [
  {
    step: "01",
    title: "Browse open shifts",
    text: "See exact hourly pay, area, and shift hours upfront — no sign-in required.",
  },
  {
    step: "02",
    title: "Quick phone check",
    text: "Create a profile in one minute. Our Ahmedabad team calls to verify your number.",
  },
  {
    step: "03",
    title: "Show up, get paid",
    text: "Enter the supervisor's 6-digit code to check in. Earnings arrive within 24 hours.",
  },
];

const SECTORS = [
  { name: "Weddings & Events", roles: "Ushers, guest registration, stage crew" },
  { name: "Hotels & Banquets", roles: "Banquet servers, stewards, setup staff" },
  { name: "Catering", roles: "Counter service, runners, kitchen prep" },
  { name: "Retail Shops", roles: "Floor sales assistants, billing support" },
  { name: "Warehouses", roles: "Packing, sorting, inventory helpers" },
];

const TRUST_PILLARS = [
  {
    tag: "01 · Identity",
    title: "18+ & phone-verified",
    text: "Our team calls every worker before their first shift and checks every business before listings go live.",
  },
  {
    tag: "02 · Ledger",
    title: "Two numbers, never hidden",
    text: "Worker pay and the 20% service fee sit on separate lines before you confirm a single rupee.",
  },
  {
    tag: "03 · Attendance",
    title: "Code-verified check-in",
    text: "6-digit check-in codes and supervisor sign-off create an auditable record for both sides.",
  },
  {
    tag: "04 · Support",
    title: "Same-day local ops",
    text: "Disputes, no-shows, and safety issues go straight to our Ahmedabad operations desk.",
  },
];

const FAQ_ITEMS = [
  {
    q: "When do workers get paid?",
    a: "Within 24 hours of attendance approval. Businesses fund shifts upfront, so worker pay is always held before the shift starts.",
  },
  {
    q: "What happens if a worker doesn't show up?",
    a: "Mark it as a no-show. The worker is not paid, the slot reopens for backup workers, and repeat no-shows lose booking access.",
  },
  {
    q: "How does verification work?",
    a: "Every worker confirms they are 18+ and completes a phone verification call with our team. Every business is reviewed before its first listing goes live.",
  },
  {
    q: "What does Workforce cost?",
    a: "Workers pay ₹0. Businesses pay the worker's hourly rate plus a 20% service fee, shown separately before confirmation.",
  },
  {
    q: "Who can join as a worker?",
    a: "Anyone 18 or older in Ahmedabad with an active phone number. No upfront documents required to browse and start.",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-dvh bg-surface font-sans text-ink">
      {/* ===== Top Navigation ===== */}
      <header className="sticky top-0 z-30 border-b border-stroke bg-surface/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-6">
          <div className="flex items-center gap-3">
            <a href="/" className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white">
                W
              </span>
              <span className="text-base font-bold tracking-tight text-ink">Workforce</span>
            </a>
            <span className="hidden rounded-full border border-stroke bg-card px-2.5 py-0.5 text-[11px] font-medium text-ink-muted sm:inline-block">
              Ahmedabad Pilot
            </span>
          </div>

          <nav className="hidden items-center gap-6 text-sm font-medium text-ink-muted md:flex">
            <a href="#how-it-works" className="transition-colors hover:text-ink">
              How it works
            </a>
            <a href="#pricing" className="transition-colors hover:text-ink">
              Pricing
            </a>
            <a href="#faq" className="transition-colors hover:text-ink">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <a
              href="/work"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Worker app
            </a>
            <a
              href="/sign-in"
              className={buttonVariants({ variant: "primary", size: "sm" })}
            >
              Business sign in
            </a>
          </div>
        </div>
      </header>

      {/* ===== Hero ===== */}
      <section className="border-b border-stroke">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-stroke bg-card px-3 py-1 text-xs font-medium text-ink-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
              Live in Ahmedabad · Events, Hospitality & Retail
            </div>

            <h1 className="mt-5 text-balance text-4xl font-bold tracking-tight text-ink sm:text-5xl lg:text-[3.5rem] lg:leading-[1.08]">
              Work when you want.
              <br />
              <span className="text-brand">Hire when you need.</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-muted sm:text-lg">
              Phone-verified shift workers for weddings, banquets, catering, and shops — with
              code-verified attendance and payouts within 24 hours.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href="/sign-in"
                className={buttonVariants({ variant: "action", size: "lg" })}
              >
                I need staff
              </a>
              <a
                href="/work"
                className={buttonVariants({ variant: "outline", size: "lg" })}
              >
                I want work
              </a>
            </div>

            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 border-t border-stroke pt-6 text-xs font-medium text-ink-muted">
              <span>₹0 fee for workers</span>
              <span>·</span>
              <span>18+ phone-verified roster</span>
              <span>·</span>
              <span>No app download required</span>
            </div>
          </div>

          {/* Product preview card — shows the real mechanics */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-stroke bg-card p-5 shadow-sm">
              <div className="flex items-center justify-between border-b border-stroke pb-3.5">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">
                    Tonight · 6:00 PM – 11:00 PM
                  </p>
                  <p className="mt-0.5 text-base font-bold text-ink">
                    Banquet Servers · Sindhu Bhavan Rd
                  </p>
                </div>
                <Badge variant="success" dot>
                  Live
                </Badge>
              </div>

              <div className="mt-4 space-y-2.5">
                <div className="flex items-center justify-between rounded-xl border border-stroke bg-surface/70 px-3.5 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-ink">Rohan Patel</p>
                    <p className="text-xs text-ink-muted">Phone verified · Gujarati, Hindi</p>
                  </div>
                  <span className="rounded-md bg-brand-soft px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-brand">
                    482 910
                  </span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-stroke bg-surface/70 px-3.5 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-ink">Kiran Solanki</p>
                    <p className="text-xs text-ink-muted">Phone verified · Gujarati, English</p>
                  </div>
                  <Badge variant="info">Checked in</Badge>
                </div>
              </div>

              <div className="mt-4 rounded-xl bg-surface-muted/80 p-3.5 text-xs">
                <div className="flex items-center justify-between text-ink-muted">
                  <span>Worker pay (5 hrs × ₹140)</span>
                  <span className="font-semibold text-ink tabular-nums">₹700</span>
                </div>
                <div className="mt-1.5 flex items-center justify-between text-ink-muted">
                  <span>Service fee (20%)</span>
                  <span className="font-semibold text-ink tabular-nums">₹140</span>
                </div>
                <div className="mt-2 flex items-center justify-between border-t border-stroke pt-2 font-semibold text-ink">
                  <span>Total per worker</span>
                  <span className="tabular-nums text-brand">₹840</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== The Problem + Two Ways to Hire ===== */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand">
              The reality
            </p>
            <h2 className="mt-2 text-balance text-3xl font-bold tracking-tight text-ink">
              50 guests arriving. 3 helpers missing.
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-ink-muted sm:text-base">
              Finding reliable shift staff in Ahmedabad shouldn&apos;t mean paying agency markups
              or gambling on last-minute WhatsApp forwards. And workers shouldn&apos;t need
              connections to find honest, on-time pay.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            <div className="flex flex-col justify-between rounded-2xl border border-stroke bg-card p-6">
              <div>
                <Badge variant="neutral">Self-service</Badge>
                <h3 className="mt-3 text-lg font-bold text-ink">Pick your own team</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Post a shift, review verified applicants, and confirm your roster directly.
                </p>
              </div>
              <div className="mt-6">
                <a
                  href="/sign-in"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Post a job
                </a>
              </div>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border-2 border-brand/25 bg-card p-6">
              <div>
                <Badge variant="action">Managed</Badge>
                <h3 className="mt-3 text-lg font-bold text-ink">Let our team arrange it</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                  Tell us headcount and dates. We source, schedule, and handle backup replacements.
                </p>
              </div>
              <div className="mt-6">
                <a
                  href="/sign-in"
                  className={buttonVariants({ variant: "action", size: "sm" })}
                >
                  Request staffing
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== How It Works ===== */}
      <section id="how-it-works" className="border-y border-stroke bg-card py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-brand">
              How it works
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
              Three steps, no middlemen
            </h2>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            <div className="rounded-2xl border border-stroke bg-surface p-6 sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-brand">
                For businesses
              </p>
              <ol className="mt-5 divide-y divide-stroke">
                {HOW_IT_WORKS_BUSINESS.map((item) => (
                  <li key={item.step} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                    <span className="font-mono text-sm font-bold text-brand">{item.step}</span>
                    <div>
                      <p className="font-semibold text-ink">{item.title}</p>
                      <p className="mt-1 text-sm text-ink-muted">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl border border-stroke bg-surface p-6 sm:p-7">
              <p className="text-xs font-semibold uppercase tracking-wider text-action-foreground">
                For workers
              </p>
              <ol className="mt-5 divide-y divide-stroke">
                {HOW_IT_WORKS_WORKER.map((item) => (
                  <li key={item.step} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                    <span className="font-mono text-sm font-bold text-ink">{item.step}</span>
                    <div>
                      <p className="font-semibold text-ink">{item.title}</p>
                      <p className="mt-1 text-sm text-ink-muted">{item.text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* ===== Sectors ===== */}
      <section className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-brand">
              Where we operate
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
              Built for on-ground teams
            </h2>
          </div>
          <p className="text-sm text-ink-muted">
            Starting across Ahmedabad&apos;s event, hospitality, and retail corridors.
          </p>
        </div>

        <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SECTORS.map((sector) => (
            <div key={sector.name} className="rounded-xl border border-stroke bg-card p-4">
              <p className="font-semibold text-ink">{sector.name}</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{sector.roles}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ===== Trust ===== */}
      <section className="border-y border-stroke bg-card py-16">
        <div className="mx-auto max-w-6xl px-5 sm:px-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">
            Built for trust
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
            Accountability on every shift
          </h2>

          <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_PILLARS.map((item) => (
              <div key={item.title} className="rounded-xl border border-stroke bg-surface p-5">
                <p className="font-mono text-xs font-semibold text-brand">{item.tag}</p>
                <h3 className="mt-2.5 text-base font-bold text-ink">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-muted">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== Pricing ===== */}
      <section id="pricing" className="mx-auto max-w-6xl px-5 py-16 sm:px-6">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-brand">
            Clear pricing
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-ink">
            No hidden markups
          </h2>
          <p className="mt-2 text-sm text-ink-muted sm:text-base">
            You see the worker&apos;s pay and our service fee on separate lines before confirming.
          </p>
        </div>

        <div className="mt-8 grid overflow-hidden rounded-2xl border border-stroke bg-card sm:grid-cols-3">
          <div className="p-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              For workers
            </p>
            <p className="mt-3 text-4xl font-bold tracking-tight text-ink tabular-nums">₹0</p>
            <p className="mt-2 text-sm text-ink-muted">
              Free to join, browse, and book shifts. Zero deductions from your pay.
            </p>
          </div>
          <div className="border-t border-stroke p-7 sm:border-l sm:border-t-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Worker hourly pay
            </p>
            <p className="mt-3 text-4xl font-bold tracking-tight text-brand tabular-nums">₹120+</p>
            <p className="mt-2 text-sm text-ink-muted">
              Set by the business per role. Credited within 24 hours of attendance approval.
            </p>
          </div>
          <div className="border-t border-stroke p-7 sm:border-l sm:border-t-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
              Platform service fee
            </p>
            <p className="mt-3 text-4xl font-bold tracking-tight text-ink tabular-nums">20%</p>
            <p className="mt-2 text-sm text-ink-muted">
              Of worker pay. Itemized on every quote and invoice alongside applicable tax.
            </p>
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section id="faq" className="mx-auto max-w-3xl px-5 pb-16 pt-4 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          Frequently asked questions
        </h2>
        <div className="mt-6 divide-y divide-stroke rounded-2xl border border-stroke bg-card px-6">
          {FAQ_ITEMS.map((item) => (
            <details key={item.q} className="group py-4">
              <summary className="cursor-pointer list-none font-semibold text-ink marker:hidden [&::-webkit-details-marker]:hidden">
                <span className="flex items-center justify-between gap-4 text-sm sm:text-base">
                  {item.q}
                  <span className="text-lg text-ink-muted transition-transform group-open:rotate-45">
                    +
                  </span>
                </span>
              </summary>
              <p className="mt-2.5 text-sm leading-relaxed text-ink-muted">{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ===== Final CTA ===== */}
      <section className="bg-brand py-14 text-white">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-5 sm:px-6 md:flex-row md:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
              Ready to fill your next shift?
            </h2>
            <p className="mt-1.5 text-sm text-white/80 sm:text-base">
              Post a job in two minutes, or browse open shifts in Ahmedabad right now.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a href="/sign-in" className={buttonVariants({ variant: "action", size: "lg" })}>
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
        </div>
      </section>

      {/* ===== Footer ===== */}
      <footer className="border-t border-stroke bg-card py-7">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 text-xs text-ink-muted sm:flex-row sm:px-6">
          <p>© 2026 Workforce · Ahmedabad Pilot</p>
          <div className="flex items-center gap-5">
            <a href="/sign-in" className="hover:text-ink">
              For businesses
            </a>
            <a href="/work" className="hover:text-ink">
              For workers
            </a>
            <a
              href="https://wa.me/919999999999?text=Hi%2C%20I%20want%20to%20know%20more%20about%20Workforce"
              className="hover:text-ink"
              target="_blank"
              rel="noopener noreferrer"
            >
              WhatsApp
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
