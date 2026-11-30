import { Controller, Get, Header, Inject } from '@nestjs/common';
import { AdministrationFacade } from '../application/administration.facade';

@Controller('store-settings')
export class StoreSettingsController {
  constructor(@Inject(AdministrationFacade) private readonly service: AdministrationFacade) {}
  @Get()
  @Header('Cache-Control', 'no-cache')
  settings() {
    return this.service.settings();
  }
}
