import { Module } from "@nestjs/common";
import { BusinessStaffingController, OpsStaffingController } from "./staffing.controller";
import { StaffingService } from "./staffing.service";
import { BookingModule } from "../booking/booking.module";
import { JobsModule } from "../jobs/jobs.module";

@Module({
  imports: [JobsModule, BookingModule],
  controllers: [BusinessStaffingController, OpsStaffingController],
  providers: [StaffingService],
})
export class StaffingModule {}
