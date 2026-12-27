import { Module } from "@nestjs/common";
import { WorkerSupportController, BusinessSupportController, OpsSupportController } from "./support.controller";
import { SupportService } from "./support.service";

@Module({
  controllers: [WorkerSupportController, BusinessSupportController, OpsSupportController],
  providers: [SupportService],
})
export class SupportModule {}
