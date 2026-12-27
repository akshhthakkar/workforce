import { Module } from "@nestjs/common";
import { PilotLogController } from "./pilot-log.controller";
import { PilotLogService } from "./pilot-log.service";

@Module({
  controllers: [PilotLogController],
  providers: [PilotLogService],
})
export class PilotModule {}
