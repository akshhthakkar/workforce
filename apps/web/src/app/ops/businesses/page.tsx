"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Card,
  CardContent,
  EmptyState,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@workforce/ui";
import { ApiError, apiFetch } from "@/lib/api";

type BusinessItem = {
  userId: number;
  email: string | null;
  companyName: string;
  contactName: string;
  phone: string;
  createdAt: string;
};

/** Staff console: businesses signed up during the pilot. */
export default function OpsBusinessesPage() {
  const [items, setItems] = useState<BusinessItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await apiFetch<{ items: BusinessItem[] }>("/ops/businesses");
      setItems(result.items);
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "MFA_REQUIRED") {
        window.location.assign("/sign-in");
        return;
      }
      setError(caught instanceof Error ? caught.message : "could not load businesses");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Businesses"
        description="Companies that signed up during the pilot."
      />

      {error !== null ? <Alert variant="danger">{error}</Alert> : null}

      {items === null ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-ink-muted">
            Loading businesses…
          </CardContent>
        </Card>
      ) : items.length === 0 ? (
        <EmptyState title="No businesses yet" description="New business signups will appear here." />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Email</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((business) => (
                <TableRow key={business.userId}>
                  <TableCell className="font-semibold">{business.companyName}</TableCell>
                  <TableCell>{business.contactName}</TableCell>
                  <TableCell>
                    <a className="font-medium text-brand hover:underline" href={`tel:${business.phone}`}>
                      {business.phone}
                    </a>
                  </TableCell>
                  <TableCell className="text-ink-muted">{business.email ?? "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
