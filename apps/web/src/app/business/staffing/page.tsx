"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  Textarea,
} from "@workforce/ui";
import { ApiError, apiFetch } from "@/lib/api";

type StaffingOrder = {
  orderId: number;
  title: string;
  status: "REQUESTED" | "QUOTED" | "APPROVED" | "REJECTED" | "IN_PROGRESS" | "COMPLETED";
  slotsTotal: number;
  days: number;
  quotedRupees: number | null;
  jobId: number | null;
  createdAt: string;
};

const rupees = (value: number): string => `₹${value.toLocaleString("en-IN")}`;

function statusVariant(
  status: StaffingOrder["status"],
): "success" | "danger" | "warning" | "info" {
  if (status === "APPROVED" || status === "IN_PROGRESS" || status === "COMPLETED") {
    return "success";
  }
  if (status === "REJECTED") return "danger";
  if (status === "QUOTED") return "info";
  return "warning";
}

/**
 * Managed staffing (plan v2 Stage 4): the business describes the need, ops
 * quote a price, and approval generates the job + shifts — replacements are
 * handled from the opt-in backup pool.
 */
export default function BusinessStaffingPage() {
  const [orders, setOrders] = useState<StaffingOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [venueName, setVenueName] = useState("");
  const [venueArea, setVenueArea] = useState("");
  const [venueLat, setVenueLat] = useState("23.0225");
  const [venueLng, setVenueLng] = useState("72.5714");
  const [payRupeesPerHour, setPayRupeesPerHour] = useState("");
  const [slotsTotal, setSlotsTotal] = useState("1");
  const [days, setDays] = useState("1");
  const [shiftsPerDay, setShiftsPerDay] = useState("1");

  const loadOrders = useCallback(async () => {
    setError(null);
    try {
      const page = await apiFetch<{ items: StaffingOrder[] }>("/staffing-orders/mine");
      setOrders(page.items);
    } catch (caught) {
      if (caught instanceof ApiError && caught.problem.code === "PROFILE_INCOMPLETE") {
        window.location.assign("/business-onboarding");
        return;
      }
      setError(caught instanceof Error ? caught.message : "could not load your staffing requests");
      setOrders([]);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  async function requestStaffing(): Promise<void> {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await apiFetch("/staffing-orders", {
        method: "POST",
        body: {
          title,
          description,
          venueName,
          venueArea,
          venueLat: Number(venueLat),
          venueLng: Number(venueLng),
          payRupeesPerHour: Number(payRupeesPerHour),
          slotsTotal: Number(slotsTotal),
          shiftsPerDay: Number(shiftsPerDay),
          days: Number(days),
        },
      });
      setMessage("Request sent. Our team will quote a price for you to approve.");
      setTitle("");
      setDescription("");
      await loadOrders();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.problem.detail ?? caught.problem.title);
      } else {
        setError(caught instanceof Error ? caught.message : "could not send the request");
      }
    } finally {
      setBusy(false);
    }
  }

  async function decideOrder(orderId: number, approve: boolean): Promise<void> {
    setError(null);
    setMessage(null);
    try {
      if (approve) {
        const result = await apiFetch<{ jobId: number | null }>(
          `/staffing-orders/${orderId}/approve`,
          { method: "POST" },
        );
        setMessage(
          result.jobId !== null
            ? `Approved — job #${result.jobId} created with its shifts.`
            : "Approved.",
        );
      } else {
        await apiFetch(`/staffing-orders/${orderId}/reject`, { method: "POST" });
        setMessage("Rejected.");
      }
      await loadOrders();
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.problem.detail ?? caught.problem.title);
      } else {
        setError(caught instanceof Error ? caught.message : "could not record the decision");
      }
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Managed Staffing"
        title="Let us arrange it"
        description="Our team finds, schedules, and replaces workers from the verified backup pool."
      />

      {message !== null ? <Alert variant="success">{message}</Alert> : null}
      {error !== null ? <Alert variant="danger">{error}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Request managed staffing</CardTitle>
              <CardDescription>We will send you a transparent quote to approve.</CardDescription>
            </CardHeader>
            <CardContent>
              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void requestStaffing();
                }}
              >
                <FormField label="What do you need?" htmlFor="title">
                  <Input
                    id="title"
                    required
                    minLength={4}
                    placeholder="6 banquet servers for a wedding"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                  />
                </FormField>

                <FormField label="Duties and expectations" htmlFor="description">
                  <Textarea
                    id="description"
                    required
                    minLength={10}
                    rows={3}
                    placeholder="Serving, refilling, guest guidance. Meals provided."
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </FormField>

                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField label="Venue name" htmlFor="venue-name">
                    <Input
                      id="venue-name"
                      required
                      value={venueName}
                      onChange={(event) => setVenueName(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Area" htmlFor="venue-area">
                    <Input
                      id="venue-area"
                      required
                      placeholder="Maninagar, Ahmedabad"
                      value={venueArea}
                      onChange={(event) => setVenueArea(event.target.value)}
                    />
                  </FormField>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <FormField label="Latitude" htmlFor="venue-lat">
                    <Input
                      id="venue-lat"
                      required
                      inputMode="decimal"
                      value={venueLat}
                      onChange={(event) => setVenueLat(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Longitude" htmlFor="venue-lng">
                    <Input
                      id="venue-lng"
                      required
                      inputMode="decimal"
                      value={venueLng}
                      onChange={(event) => setVenueLng(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Pay / hr (₹)" htmlFor="pay">
                    <Input
                      id="pay"
                      required
                      inputMode="numeric"
                      placeholder="120"
                      value={payRupeesPerHour}
                      onChange={(event) => setPayRupeesPerHour(event.target.value)}
                    />
                  </FormField>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <FormField label="Workers" htmlFor="slots">
                    <Input
                      id="slots"
                      required
                      type="number"
                      min={1}
                      max={500}
                      value={slotsTotal}
                      onChange={(event) => setSlotsTotal(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Days" htmlFor="days">
                    <Input
                      id="days"
                      required
                      type="number"
                      min={1}
                      max={30}
                      value={days}
                      onChange={(event) => setDays(event.target.value)}
                    />
                  </FormField>
                  <FormField label="Shifts / day" htmlFor="shifts-per-day">
                    <Input
                      id="shifts-per-day"
                      required
                      type="number"
                      min={1}
                      max={3}
                      value={shiftsPerDay}
                      onChange={(event) => setShiftsPerDay(event.target.value)}
                    />
                  </FormField>
                </div>

                <Button type="submit" variant="action" size="lg" className="w-full" disabled={busy}>
                  {busy ? "Sending…" : "Request staffing"}
                </Button>
              </form>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-3 lg:col-span-7">
          <h2 className="text-base font-semibold text-ink">My staffing requests</h2>
          {orders === null ? (
            <Card>
              <CardContent className="py-8 text-center text-sm text-ink-muted">
                Loading requests…
              </CardContent>
            </Card>
          ) : orders.length === 0 ? (
            <EmptyState
              title="Nothing requested yet"
              description="Submit a staffing request and our team will prepare a quote."
            />
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <Card key={order.orderId}>
                  <CardContent className="space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-semibold text-ink">{order.title}</p>
                        <p className="mt-0.5 text-sm text-ink-muted">
                          {order.slotsTotal} worker{order.slotsTotal > 1 ? "s" : ""} · {order.days}{" "}
                          day{order.days > 1 ? "s" : ""} ·{" "}
                          {new Date(order.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                          })}
                        </p>
                      </div>
                      <Badge variant={statusVariant(order.status)} dot>
                        {order.status.toLowerCase()}
                      </Badge>
                    </div>

                    {order.quotedRupees !== null ? (
                      <p className="text-sm text-ink">
                        Quoted:{" "}
                        <span className="font-semibold tabular-nums">
                          {rupees(order.quotedRupees)}
                        </span>
                      </p>
                    ) : null}
                    {order.jobId !== null ? (
                      <p className="text-xs text-ink-muted">Job #{order.jobId} created.</p>
                    ) : null}

                    {order.status === "QUOTED" ? (
                      <div className="flex gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="action"
                          onClick={() => void decideOrder(order.orderId, true)}
                        >
                          Approve quote
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => void decideOrder(order.orderId, false)}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
