import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/identity.module';
import { GridController } from './api/grid.controller';
import { GridService } from './application/grid.service';
import { GridStore } from './application/grid.store';
import { PrismaGridStore } from './infrastructure/prisma-grid.store';
@Module({
  imports: [DatabaseModule, IdentityModule],
  controllers: [GridController],
  providers: [GridService, { provide: GridStore, useClass: PrismaGridStore }],
})
export class GridModule {}
