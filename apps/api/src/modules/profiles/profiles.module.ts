import { Module } from "@nestjs/common";
import { ProfilesController, WorkerBackupPoolController } from "./profiles.controller";
import { ProfilesService } from "./profiles.service";

@Module({
  controllers: [ProfilesController, WorkerBackupPoolController],
  providers: [ProfilesService],
})
export class ProfilesModule {}
