import { Controller, Get, Header, Inject, ServiceUnavailableException } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { HealthService } from './application/health.service';
@Controller('health')
@SkipThrottle()
export class HealthController {
  constructor(@Inject(HealthService) private readonly health: HealthService) {}
  @Get('live')
  @Header('Cache-Control', 'no-store')
  live() {
    return { status: 'ok' };
  }
  @Get('ready')
  @Header('Cache-Control', 'no-store')
  async ready() {
    if (!(await this.health.ready())) throw new ServiceUnavailableException('NOT_READY');
    return { status: 'ok' };
  }
}
