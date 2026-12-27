import type { HTMLAttributes, ReactNode } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./button";

export const alertVariants = cva("rounded-xl border px-4 py-3 text-sm", {
  variants: {
    variant: {
      info: "border-info/25 bg-info-soft/60 text-info",
      success: "border-success/25 bg-success-soft/60 text-success",
      warning: "border-warning/25 bg-warning-soft/70 text-warning",
      danger: "border-danger/25 bg-danger-soft/70 text-danger",
    },
  },
  defaultVariants: { variant: "info" },
});

export interface AlertProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  title?: string;
  children: ReactNode;
}

export function Alert({ className, variant, title, children, ...props }: AlertProps) {
  return (
    <div role="status" className={cn(alertVariants({ variant }), className)} {...props}>
      {title ? <p className="font-semibold">{title}</p> : null}
      <div className={title ? "mt-0.5 opacity-95" : undefined}>{children}</div>
    </div>
  );
}
