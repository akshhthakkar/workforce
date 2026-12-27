import { describe, expect, it } from "vitest";
import { businessSignupSchema, workerSignupSchema } from "../src/modules/profiles/signup.dto";
import { pilotEntrySchema } from "../src/modules/pilot/pilot.dto";

const validWorker = {
  fullName: "Ravi Patel",
  phone: "+919999999999",
  area: "Maninagar, Ahmedabad",
  languages: ["gu", "hi"],
  adultConfirmed: true,
};

describe("workerSignupSchema", () => {
  it("accepts the minimal intake and stores the 18+ flag", () => {
    expect(workerSignupSchema.safeParse(validWorker).success).toBe(true);
  });

  it("rejects a missing 18+ confirmation, bad phone and no languages", () => {
    expect(workerSignupSchema.safeParse({ ...validWorker, adultConfirmed: false }).success).toBe(false);
    expect(workerSignupSchema.safeParse({ ...validWorker, phone: "12345" }).success).toBe(false);
    expect(workerSignupSchema.safeParse({ ...validWorker, languages: [] }).success).toBe(false);
    expect(workerSignupSchema.safeParse({ ...validWorker, languages: ["ta"] }).success).toBe(false);
  });
});

describe("businessSignupSchema", () => {
  it("accepts a business and rejects a short company name", () => {
    expect(
      businessSignupSchema.safeParse({
        companyName: "Shree Caterers",
        contactName: "Mehta",
        phone: "9999999999",
      }).success,
    ).toBe(true);
    expect(
      businessSignupSchema.safeParse({ companyName: "S", contactName: "Mehta", phone: "9999999999" })
        .success,
    ).toBe(false);
  });
});

describe("pilotEntrySchema", () => {
  it("requires a paise amount on payments and accepts integer paise only", () => {
    const base = {
      entryType: "PAYMENT",
      workerName: "Ravi Patel",
      workerPhone: "+919999999999",
      occurredOn: "2026-12-27",
      payload: { method: "UPI", paidOn: "2026-12-27" },
    };
    expect(pilotEntrySchema.safeParse({ ...base, amountPaise: 45000 }).success).toBe(true);
    expect(pilotEntrySchema.safeParse({ ...base, amountPaise: 45000.5 }).success).toBe(false);
    expect(pilotEntrySchema.safeParse({ ...base, amountPaise: -1 }).success).toBe(false);
    expect(pilotEntrySchema.safeParse({ ...base }).success).toBe(false);
  });
});
