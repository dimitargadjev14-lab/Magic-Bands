import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/identity.module';
import { ManagementController, CustomerOrdersController } from './api/management.controller';
import { ManagementService } from './application/management.service';
import { ManagementStore } from './application/management.store';
import { PrismaManagementStore } from './infrastructure/prisma-management.store';
@Module({
  imports: [DatabaseModule, IdentityModule],
  controllers: [ManagementController, CustomerOrdersController],
  providers: [ManagementService, { provide: ManagementStore, useClass: PrismaManagementStore }],
})
export class OrdersModule {}
