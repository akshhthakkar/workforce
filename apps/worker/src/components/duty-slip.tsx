import type { ReactNode } from "react";

const part = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(iso).toLocaleString("en-IN", options);

export const timeRange = (startsAt: string, endsAt: string): string =>
  `${part(startsAt, { hour: "numeric", minute: "2-digit" })} to ${part(endsAt, { hour: "numeric", minute: "2-digit" })}`;

export const startTime = (iso: string): string => part(iso, { hour: "numeric", minute: "2-digit" });

export const rupees = (value: number): string => `₹${value.toLocaleString("en-IN")}`;

/**
 * One shift as a duty slip: the day to the left, what and where beside it, and
 * a tear-off stub below for pay and actions.
 */
export function DutySlip({
  startsAt,
  title,
  lines,
  stub,
  href,
  children,
}: {
  startsAt: string;
  title: string;
  lines: ReactNode[];
  stub: ReactNode;
  href?: string;
  children?: ReactNode;
}) {
  const body = (
    <>
      <div className="flex gap-4 p-4">
        <div className="w-12 shrink-0 text-center" aria-label={part(startsAt, { weekday: "long", day: "numeric", month: "long" })}>
          <p className="text-xs font-semibold text-brand">{part(startsAt, { weekday: "short" })}</p>
          <p className="text-3xl font-bold leading-none tabular-nums text-ink">{part(startsAt, { day: "numeric" })}</p>
          <p className="mt-1 text-xs text-ink-muted">{part(startsAt, { month: "short" })}</p>
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold leading-snug text-ink">{title}</h3>
          {lines.map((line, index) => (
            <p key={index} className="mt-0.5 text-sm text-ink-muted">
              {line}
            </p>
          ))}
        </div>
      </div>
      <div className="relative border-t border-dashed border-stroke px-4 py-3">
        <span aria-hidden="true" className="absolute -left-2 -top-2 h-4 w-4 rounded-full border border-stroke bg-surface" />
        <span aria-hidden="true" className="absolute -right-2 -top-2 h-4 w-4 rounded-full border border-stroke bg-surface" />
        {stub}
      </div>
      {children ? <div className="px-4 pb-4">{children}</div> : null}
    </>
  );
  const shell = "block overflow-hidden rounded-2xl border border-stroke bg-card";
  return href ? (
    <a href={href} className={`${shell} transition-[border-color,transform] hover:border-brand/50 active:scale-[0.99]`}>
      {body}
    </a>
  ) : (
    <article className={shell}>{body}</article>
  );
}

/** Placeholder with the same shape as a slip, so nothing jumps on load. */
export function SlipSkeletons({ count = 3 }: { count?: number }) {
  return (
    <div role="status" className="space-y-3">
      <span className="sr-only">Loading</span>
      {Array.from({ length: count }, (_, index) => (
        <div key={index} aria-hidden="true" className="animate-pulse rounded-2xl border border-stroke bg-card">
          <div className="flex gap-4 p-4">
            <div className="h-14 w-12 rounded-md bg-surface-muted" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="h-4 w-2/3 rounded bg-surface-muted" />
              <div className="h-3 w-1/2 rounded bg-surface-muted" />
            </div>
          </div>
          <div className="border-t border-dashed border-stroke px-4 py-3">
            <div className="h-5 w-24 rounded bg-surface-muted" />
          </div>
        </div>
      ))}
    </div>
  );
}
