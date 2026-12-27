import type { ReactNode } from "react";
import { cn } from "./button";

export interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  badge?: ReactNode;
  className?: string;
}

export function StatCard({ label, value, hint, badge, className }: StatCardProps) {
  return (
    <div
      className={cn(
        "rounded-xl border border-stroke bg-card p-5 shadow-xs transition-shadow hover:shadow-sm",
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-ink-muted">{label}</p>
        {badge}
      </div>
      <p className="mt-2.5 text-2xl font-bold tracking-tight text-ink tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}
