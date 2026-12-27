import { Module } from "@nestjs/common";
import { BusinessStaffingController, OpsStaffingController } from "./staffing.controller";
import { StaffingService } from "./staffing.service";

@Module({
  controllers: [BusinessStaffingController, OpsStaffingController],
  providers: [StaffingService],
})
export class StaffingModule {}
