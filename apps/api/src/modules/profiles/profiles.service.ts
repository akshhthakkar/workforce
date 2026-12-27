import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";
import type { AuditService } from "../platform/audit.service";
import type { ConsentService} from "../platform/consent.service";
import { ConsentType } from "../platform/consent.service";
import type { RateLimitService } from "../platform/rate-limit.service";
import type { AuthIdentity } from "../identity/auth.types";
import type { BusinessSignupInput, WorkerSignupInput } from "./signup.dto";

const SIGNUP_RATE_LIMIT = 10;
const SIGNUP_RATE_WINDOW_SECONDS = 60 * 60;

function conflict(message: string): HttpException {
  return new HttpException({ code: "ROLE_CONFLICT", message }, 409);
}

function profileIncomplete(message: string): HttpException {
  return new HttpException({ code: "PROFILE_INCOMPLETE", message }, 403);
}

/**
 * Creates or updates the minimal Stage 1 profiles and the users row behind
 * them. First signup links the Supabase auth uid to a role; re-submitting
 * refreshes the profile, re-records consent, and audits every mutation.
 */
@Injectable()
export class ProfilesService {
  constructor(
    @Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient,
    private readonly audit: AuditService,
    private readonly consent: ConsentService,
    private readonly rateLimit: RateLimitService,
  ) {}

  async upsertWorker(
    identity: AuthIdentity,
    input: WorkerSignupInput,
    requestId: string,
  ): Promise<{ userId: number }> {
    const allowed = await this.rateLimit.consume(
      `signup:worker:${identity.supabase.id}`,
      SIGNUP_RATE_LIMIT,
      SIGNUP_RATE_WINDOW_SECONDS,
    );
    if (!allowed) {
      throw new HttpException(
        { code: "RATE_LIMITED", message: "too many signup attempts, try again later" },
        429,
      );
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { authUserId: identity.supabase.id } });
      if (existing !== null && existing.role !== "WORKER") {
        throw conflict("this account is already registered with a different role");
      }
      const row =
        existing ??
        (await tx.user.create({
          data: {
            authUserId: identity.supabase.id,
            email: identity.supabase.email,
            phone: input.phone,
            role: "WORKER",
          },
        }));
      if (existing !== null) {
        await tx.user.update({ where: { id: row.id }, data: { phone: input.phone } });
      }

      const profile = await tx.workerProfile.upsert({
        where: { userId: row.id },
        create: {
          userId: row.id,
          fullName: input.fullName,
          phone: input.phone,
          area: input.area,
          languages: input.languages,
        },
        update: {
          fullName: input.fullName,
          phone: input.phone,
          area: input.area,
          languages: input.languages,
        },
      });
      return { userId: row.id, profileId: profile.id };
    });

    await this.consent.record(user.userId, ConsentType.SIGNUP_NOTICE);
    await this.consent.record(user.userId, ConsentType.ADULT_ATTESTATION);
    await this.audit.record({
      actorUserId: user.userId,
      action: "worker_profile.upsert",
      entityType: "worker_profile",
      entityId: String(user.profileId),
      after: { fullName: input.fullName, phone: input.phone, area: input.area },
      requestId,
    });
    return { userId: user.userId };
  }

  async upsertBusiness(
    identity: AuthIdentity,
    input: BusinessSignupInput,
    requestId: string,
  ): Promise<{ userId: number }> {
    const allowed = await this.rateLimit.consume(
      `signup:business:${identity.supabase.id}`,
      SIGNUP_RATE_LIMIT,
      SIGNUP_RATE_WINDOW_SECONDS,
    );
    if (!allowed) {
      throw new HttpException(
        { code: "RATE_LIMITED", message: "too many signup attempts, try again later" },
        429,
      );
    }

    const user = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({ where: { authUserId: identity.supabase.id } });
      if (existing !== null && existing.role !== "BUSINESS") {
        throw conflict("this account is already registered with a different role");
      }
      const row =
        existing ??
        (await tx.user.create({
          data: {
            authUserId: identity.supabase.id,
            email: identity.supabase.email,
            phone: input.phone,
            role: "BUSINESS",
          },
        }));
      if (existing !== null) {
        await tx.user.update({ where: { id: row.id }, data: { phone: input.phone } });
      }

      const profile = await tx.businessProfile.upsert({
        where: { userId: row.id },
        create: {
          userId: row.id,
          companyName: input.companyName,
          contactName: input.contactName,
          phone: input.phone,
        },
        update: {
          companyName: input.companyName,
          contactName: input.contactName,
          phone: input.phone,
        },
      });
      return { userId: row.id, profileId: profile.id };
    });

    await this.consent.record(user.userId, ConsentType.SIGNUP_NOTICE);
    await this.audit.record({
      actorUserId: user.userId,
      action: "business_profile.upsert",
      entityType: "business_profile",
      entityId: String(user.profileId),
      after: { companyName: input.companyName, contactName: input.contactName },
      requestId,
    });
    return { userId: user.userId };
  }

  /**
   * Join or leave the backup pool (plan v2 Stage 4) — the opt-in roster that
   * managed-staffing replacements pull from. Explicit set, not a toggle, so
   * a retried request converges on the same state.
   */
  async setBackupPool(
    identity: AuthIdentity,
    backupPool: boolean,
    requestId: string,
  ): Promise<{ backupPool: boolean }> {
    if (identity.appUser === null) {
      throw profileIncomplete("complete your worker profile first");
    }
    const profile = await this.prisma.workerProfile.findUnique({
      where: { userId: identity.appUser.id },
      select: { id: true },
    });
    if (profile === null) {
      throw profileIncomplete("complete your worker profile first");
    }
    await this.prisma.workerProfile.update({
      where: { userId: identity.appUser.id },
      data: { backupPool },
    });
    await this.audit.record({
      actorUserId: identity.appUser.id,
      action: "worker_profile.backup_pool",
      entityType: "worker_profile",
      entityId: String(profile.id),
      after: { backupPool },
      requestId,
    });
    return { backupPool };
  }
}
