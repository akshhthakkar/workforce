"use client";

import { useState, type ReactNode } from "react";
import { cn } from "./button";

export interface NavItem {
  label: string;
  href: string;
  active?: boolean;
  badge?: string;
}

export interface DashboardShellProps {
  brandTitle: string;
  brandSubtitle?: string;
  brandHref?: string;
  navItems: NavItem[];
  headerRight?: ReactNode;
  children: ReactNode;
}

export function DashboardShell({
  brandTitle,
  brandSubtitle,
  brandHref = "/",
  navItems,
  headerRight,
  children,
}: DashboardShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="min-h-dvh bg-surface text-ink lg:flex">
      {/* Mobile backdrop */}
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
          className="fixed inset-0 z-30 bg-ink/40 backdrop-blur-[1px] lg:hidden"
        />
      ) : null}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-stroke bg-card transition-transform duration-200 lg:static lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-stroke px-5">
          <a href={brandHref} className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-sm font-bold text-white shadow-xs">
              W
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-bold text-ink">{brandTitle}</span>
              {brandSubtitle ? (
                <span className="block text-[11px] font-medium text-ink-muted">
                  {brandSubtitle}
                </span>
              ) : null}
            </div>
          </a>
        </div>

        <nav aria-label="Sidebar" className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                item.active
                  ? "bg-brand-soft text-brand"
                  : "text-ink-muted hover:bg-surface hover:text-ink",
              )}
            >
              <span>{item.label}</span>
              {item.badge ? (
                <span className="rounded-full bg-brand/10 px-2 py-0.5 text-[11px] font-semibold text-brand">
                  {item.badge}
                </span>
              ) : null}
            </a>
          ))}
        </nav>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-stroke bg-card/90 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen((v) => !v)}
              aria-label="Toggle navigation"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stroke bg-card text-ink hover:bg-surface lg:hidden"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                aria-hidden="true"
              >
                <path strokeLinecap="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <span className="text-sm font-semibold text-ink lg:hidden">{brandTitle}</span>
          </div>
          <div className="flex items-center gap-3">{headerRight}</div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
