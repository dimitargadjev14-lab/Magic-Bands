import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database.module';
import { IdentityModule } from '../identity/identity.module';
import { AdministrationController } from './api/administration.controller';
import { StoreSettingsController } from './api/store-settings.controller';
import { AdministrationService } from './application/administration.service';
import { AdministrationStore } from './application/administration.store';
import { PrismaAdministrationStore } from './infrastructure/prisma-administration.store';

@Module({
  imports: [DatabaseModule, IdentityModule],
  controllers: [AdministrationController, StoreSettingsController],
  providers: [
    AdministrationService,
    { provide: AdministrationStore, useClass: PrismaAdministrationStore },
  ],
})
export class AdministrationModule {}
