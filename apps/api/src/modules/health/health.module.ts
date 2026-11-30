import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { HealthController } from './health.controller';
import { HealthService } from './application/health.service';
import { HealthStore } from './application/health.store';
import { PrismaHealthStore } from './infrastructure/health.store';
@Module({
  imports: [DatabaseModule],
  controllers: [HealthController],
  providers: [HealthService, { provide: HealthStore, useClass: PrismaHealthStore }],
})
export class HealthModule {}
