import { Controller, Get, Header, Inject } from '@nestjs/common';
import { AdministrationService } from '../application/administration.service';

@Controller('store-settings')
export class StoreSettingsController {
  constructor(@Inject(AdministrationService) private readonly service: AdministrationService) {}
  @Get()
  @Header('Cache-Control', 'no-cache')
  settings() {
    return this.service.settings();
  }
}
