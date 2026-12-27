import { Module } from "@nestjs/common";
import { BusinessJobsController, OpsJobsController, PublicJobsController } from "./jobs.controller";
import { JobsService } from "./jobs.service";

@Module({
  // Order matters: the public `jobs/:id` would otherwise capture `jobs/mine`.
  controllers: [BusinessJobsController, PublicJobsController, OpsJobsController],
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}
