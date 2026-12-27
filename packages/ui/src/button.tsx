import type { ButtonHTMLAttributes } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import clsx, { type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Merges class lists with Tailwind-aware conflict resolution. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg font-semibold tracking-[-0.01em] transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand active:scale-[0.985] disabled:pointer-events-none disabled:opacity-50 cursor-pointer select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-brand text-white shadow-xs hover:bg-brand/92 hover:shadow-sm active:bg-brand",
        action:
          "bg-action text-action-foreground shadow-xs hover:bg-action/90 hover:shadow-sm active:bg-action",
        outline:
          "border border-stroke bg-card text-ink shadow-2xs hover:border-brand/40 hover:bg-surface-muted/60 hover:text-brand",
        ghost: "bg-transparent text-ink-muted hover:bg-brand/5 hover:text-brand",
        subtle: "bg-brand-soft text-brand hover:bg-brand/15",
        danger: "bg-danger text-white shadow-xs hover:bg-danger/90",
      },
      size: {
        xs: "h-8 px-2.5 text-xs",
        sm: "h-9 px-3.5 text-sm",
        md: "h-11 px-5 text-base",
        lg: "h-12 px-6 text-base",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = "button", ...props }: ButtonProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
