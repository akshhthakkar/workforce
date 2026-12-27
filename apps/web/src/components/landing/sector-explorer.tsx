"use client";

import { useState } from "react";
import { Badge, buttonVariants } from "@workforce/ui";

const SECTORS = [
  {
    id: "weddings",
    name: "Weddings & Events",
    rate: "₹140–₹200/hr",
    typicalShift: "5–8 hours",
    roles: ["Event ushers", "Guest registration", "Stage & decor crew", "VIP hospitality"],
    note: "Ideal for sangeet nights, receptions, exhibitions, and corporate summits.",
  },
  {
    id: "hotels",
    name: "Hotels & Banquets",
    rate: "₹130–₹180/hr",
    typicalShift: "6–9 hours",
    roles: ["Banquet servers", "Stewards", "Buffet runners", "Hall setup staff"],
    note: "Scale up for weekend conventions and wedding seasons without permanent payroll.",
  },
  {
    id: "catering",
    name: "Catering",
    rate: "₹130–₹170/hr",
    typicalShift: "5–8 hours",
    roles: ["Counter service", "Chafing & refill", "Kitchen prep helpers", "Plate clearing"],
    note: "Verified crew who know service etiquette and show up on time.",
  },
  {
    id: "retail",
    name: "Retail Shops",
    rate: "₹120–₹160/hr",
    typicalShift: "8 hours",
    roles: ["Floor sales helpers", "Billing & bagging", "Stock replenishment", "Festival rush"],
    note: "Cover Diwali, weekend sales, and peak evening footfall.",
  },
  {
    id: "warehouses",
    name: "Warehouses",
    rate: "₹125–₹165/hr",
    typicalShift: "8 hours",
    roles: ["Order packing", "Sorting & tagging", "Inventory counts", "Dispatch loading"],
    note: "Reliable extra hands for seasonal spikes and stock audits.",
  },
];

export function SectorExplorer() {
  const [activeId, setActiveId] = useState<string>("weddings");
  const active = SECTORS.find((s) => s.id === activeId) ?? SECTORS[0]!;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {SECTORS.map((sector) => {
          const isSelected = sector.id === active.id;
          return (
            <button
              key={sector.id}
              type="button"
              onClick={() => setActiveId(sector.id)}
              className={`cursor-pointer rounded-lg border px-3.5 py-2 text-sm font-semibold transition-colors ${
                isSelected
                  ? "border-brand bg-brand text-white"
                  : "border-stroke bg-card text-ink-muted hover:border-brand/40 hover:text-ink"
              }`}
            >
              {sector.name}
            </button>
          );
        })}
      </div>

      <div className="grid gap-6 rounded-2xl border border-stroke bg-card p-6 sm:grid-cols-12">
        <div className="space-y-2 sm:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold text-ink">{active.name}</h3>
            <Badge variant="brand">{active.rate}</Badge>
            <Badge variant="neutral">{active.typicalShift}</Badge>
          </div>
          <p className="text-sm leading-relaxed text-ink-muted">{active.note}</p>
          <div className="pt-2">
            <a
              href="/sign-in"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Hire for {active.name}
            </a>
          </div>
        </div>

        <div className="sm:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Common roles
          </p>
          <ul className="mt-2.5 grid grid-cols-2 gap-2 text-sm">
            {active.roles.map((role) => (
              <li
                key={role}
                className="rounded-lg border border-stroke bg-surface/70 px-3 py-2 text-xs font-medium text-ink"
              >
                {role}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
