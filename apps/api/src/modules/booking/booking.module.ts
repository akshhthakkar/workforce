import { Module } from "@nestjs/common";
import { BusinessBookingsController, WorkerBookingsController } from "./booking.controller";
import { BookingService } from "./booking.service";

@Module({
  controllers: [WorkerBookingsController, BusinessBookingsController],
  providers: [BookingService],
  exports: [BookingService],
})
export class BookingModule {}
