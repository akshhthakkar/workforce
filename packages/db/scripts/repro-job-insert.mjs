/** One-off repro: create a Job row exactly as the service does, logging SQL. */
import { Prisma, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient({
  log: [{ emit: "event", level: "query" }, { emit: "stdout", level: "error" }],
});
prisma.$on("query", (event) => {
  console.log("SQL:", event.query);
  console.log("PARAMS:", event.params);
});
try {
  const job = await prisma.job.create({
    data: {
      title: "Diagnostic job",
      description: "Temporary row from the diagnostic script; deleted immediately.",
      venueName: "Diagnostic Venue",
      venueArea: "Ahmedabad",
      venueLat: new Prisma.Decimal(23.0225),
      venueLng: new Prisma.Decimal(72.5714),
      payPaisePerHour: 12000n,
      status: "SUBMITTED",
    },
  });
  console.log("insert ok, job id:", job.id);
  await prisma.job.delete({ where: { id: job.id } });
  console.log("cleanup ok");
} finally {
  await prisma.$disconnect();
}
