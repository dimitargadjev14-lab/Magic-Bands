import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/public-module';
import { AdministrationController } from './api/administration.controller';
import { StoreSettingsController } from './api/store-settings.controller';
import { AdministrationFacade } from './application/administration.facade';
import { AdministrationStore } from './application/administration.store';
import { PrismaAdministrationStore } from './infrastructure/prisma-administration.store';

@Module({
  imports: [DatabaseModule, IdentityModule],
  controllers: [AdministrationController, StoreSettingsController],
  providers: [
    AdministrationFacade,
    { provide: AdministrationStore, useClass: PrismaAdministrationStore },
  ],
})
export class AdministrationModule {}
