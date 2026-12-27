import { Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";

/** Version of the signup notice every consent record points at (DPDP). */
export const SIGNUP_NOTICE_VERSION = "2026-12.1";

export const ConsentType = {
  SIGNUP_NOTICE: "SIGNUP_NOTICE",
  ADULT_ATTESTATION: "ADULT_ATTESTATION",
} as const;
export type ConsentType = (typeof ConsentType)[keyof typeof ConsentType];

/**
 * Versioned DPDP consent records (ADR 0002): the signup notice and the 18+
 * attestation are captured as durable rows, not checkbox dust.
 */
@Injectable()
export class ConsentService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  async record(userId: number, consentType: ConsentType): Promise<void> {
    await this.prisma.consentRecord.create({
      data: { userId, consentType, noticeVersion: SIGNUP_NOTICE_VERSION },
    });
  }
}
