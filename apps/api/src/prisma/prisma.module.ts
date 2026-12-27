import { Global, Inject, Injectable, Module, type OnModuleDestroy } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { prisma } from "@workforce/db";

export const PRISMA_CLIENT = Symbol("PRISMA_CLIENT");

@Injectable()
class PrismaLifecycle implements OnModuleDestroy {
  constructor(@Inject(PRISMA_CLIENT) private readonly client: PrismaClient) {}

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect();
  }
}

/**
 * Exposes the shared Prisma client (from @workforce/db) as a global provider.
 * Symbol tokens plus explicit @Inject keep dependency resolution working
 * under esbuild-based tooling (vitest), which does not emit design:paramtypes.
 */
@Global()
@Module({
  providers: [{ provide: PRISMA_CLIENT, useValue: prisma }, PrismaLifecycle],
  exports: [PRISMA_CLIENT],
})
export class PrismaModule {}
