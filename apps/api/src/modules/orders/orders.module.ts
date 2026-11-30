import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/public-module';
import { ManagementController, CustomerOrdersController } from './api/management.controller';
import { ManagementFacade } from './application/management.facade';
import { ManagementStore } from './application/management.store';
import { PrismaManagementStore } from './infrastructure/prisma-management.store';
@Module({
  imports: [DatabaseModule, IdentityModule],
  controllers: [ManagementController, CustomerOrdersController],
  providers: [ManagementFacade, { provide: ManagementStore, useClass: PrismaManagementStore }],
})
export class OrdersModule {}
