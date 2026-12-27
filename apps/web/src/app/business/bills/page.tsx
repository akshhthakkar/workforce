"use client";

import { useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workforce/ui";
import { apiFetch } from "@/lib/api";

type Invoice = {
  invoiceId: number;
  status: string;
  payRupees: number;
  feeRupees: number;
  taxRupees: number;
  createdAt: string;
};

/** Business Bills: itemised invoices — pay, fee and tax shown separately. */
export default function BillsPage() {
  const [invoices, setInvoices] = useState<Invoice[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ items: Invoice[] }>("/billing/invoices")
      .then((page) => setInvoices(page.items))
      .catch((caught: unknown) => {
        setError(caught instanceof Error ? caught.message : "could not load your bills");
        setInvoices([]);
      });
  }, []);

  const totalPay = invoices?.reduce((sum, i) => sum + i.payRupees, 0) ?? 0;
  const totalFee = invoices?.reduce((sum, i) => sum + i.feeRupees + i.taxRupees, 0) ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Billing"
        title="Bills & Invoices"
        description="Worker pay, platform service fee, and tax are itemized separately on every invoice."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Invoices" value={invoices?.length ?? "—"} />
        <StatCard
          label="Total Worker Pay"
          value={invoices ? `₹${totalPay.toLocaleString("en-IN")}` : "—"}
        />
        <StatCard
          label="Total Fees & Tax"
          value={invoices ? `₹${totalFee.toLocaleString("en-IN")}` : "—"}
        />
      </div>

      {error !== null ? <Alert variant="danger">{error}</Alert> : null}

      {invoices === null ? (
        <Card>
          <CardContent className="py-8 text-center text-sm text-ink-muted">
            Loading bills…
          </CardContent>
        </Card>
      ) : invoices.length === 0 ? (
        <EmptyState
          title="No bills yet"
          description="Invoices appear here once your shifts are funded and completed."
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Worker Pay</TableHead>
                <TableHead>Service Fee</TableHead>
                <TableHead>Tax</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((invoice) => (
                <TableRow key={invoice.invoiceId}>
                  <TableCell className="font-semibold">#{invoice.invoiceId}</TableCell>
                  <TableCell className="text-ink-muted">
                    {new Date(invoice.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </TableCell>
                  <TableCell className="font-medium tabular-nums">
                    ₹{invoice.payRupees.toLocaleString("en-IN")}
                  </TableCell>
                  <TableCell className="text-ink-muted tabular-nums">
                    ₹{invoice.feeRupees.toLocaleString("en-IN")}
                  </TableCell>
                  <TableCell className="text-ink-muted tabular-nums">
                    ₹{invoice.taxRupees.toLocaleString("en-IN")}
                  </TableCell>
                  <TableCell>
                    <Badge variant={invoice.status === "PAID" ? "success" : "warning"} dot>
                      {invoice.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
