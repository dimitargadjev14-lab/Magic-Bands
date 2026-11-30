import { Body, Controller, Header, Inject, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../../identity/public';
import type { AuthenticatedRequest } from '../../identity/public';
import { OriginGuard } from '../../identity/public';
import { ClaimOrder } from '../application/claim-order';

@Controller('checkout/claim')
@UseGuards(OriginGuard, AuthGuard)
export class ClaimOrderController {
  constructor(@Inject(ClaimOrder) private readonly claim: ClaimOrder) {}
  @Post()
  @Header('Cache-Control', 'no-store')
  execute(@Body() input: unknown, @Req() request: AuthenticatedRequest) {
    return this.claim.execute(input, request.profile);
  }
}
