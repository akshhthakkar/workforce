import { Module } from "@nestjs/common";
import { BusinessJobsController, OpsJobsController, PublicJobsController } from "./jobs.controller";
import { JobsService } from "./jobs.service";

@Module({
  controllers: [PublicJobsController, BusinessJobsController, OpsJobsController],
  providers: [JobsService],
  exports: [JobsService],
})
export class JobsModule {}
