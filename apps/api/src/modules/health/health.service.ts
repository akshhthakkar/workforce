import { Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { PRISMA_CLIENT } from "../../prisma/prisma.module";

@Injectable()
export class HealthService {
  constructor(@Inject(PRISMA_CLIENT) private readonly prisma: PrismaClient) {}

  /** True when the database answers a trivial query. */
  async checkDatabase(): Promise<boolean> {
    try {
      const rows = await this.prisma.$queryRaw<Array<{ one: number }>>`SELECT 1 AS one`;
      return rows.length === 1;
    } catch {
      return false;
    }
  }
}
