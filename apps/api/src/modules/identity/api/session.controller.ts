import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  Inject,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  credentialsSchema,
  registrationSchema,
  emailRequestSchema,
  verificationSchema,
  resetPasswordSchema,
} from '@magic/contracts';
import { SessionService } from '../application/session.service';
import { OriginGuard } from './origin.guard';
import { sessionCookie } from './session-cookie';

type Reply = { setHeader: (name: string, value: string) => void };
function parse<T>(
  schema: { safeParse: (data: unknown) => { success: true; data: T } | { success: false } },
  body: unknown,
): T {
  const result = schema.safeParse(body);
  if (!result.success) throw new BadRequestException();
  return result.data;
}
@Controller('auth')
@UseGuards(OriginGuard)
@Throttle({ default: { limit: 60, ttl: 60000 } })
export class SessionController {
  constructor(@Inject(SessionService) private readonly sessions: SessionService) {}
  @Post('register')
  async register(@Body() body: unknown) {
    const data = parse(registrationSchema, body);
    await this.sessions.register(data.email, data.password, data.locale);
    return { ok: true };
  }
  @Post('login')
  async login(@Body() body: unknown, @Res({ passthrough: true }) response: Reply) {
    const data = parse(credentialsSchema, body);
    const token = await this.sessions.login(data.email, data.password);
    response.setHeader('Set-Cookie', sessionCookie(token, true));
    response.setHeader('Cache-Control', 'no-store');
    return { ok: true };
  }
  @Post('logout')
  async logout(
    @Headers('cookie') cookie: string | undefined,
    @Res({ passthrough: true }) response: Reply,
  ) {
    await this.sessions.logout(cookie);
    response.setHeader('Set-Cookie', sessionCookie('', false));
    return { ok: true };
  }
  @Post('request-verification')
  async requestVerification(@Body() body: unknown) {
    const data = parse(emailRequestSchema, body);
    await this.sessions.requestLink(data.email, 'verify', data.locale);
    return { ok: true };
  }
  @Post('request-reset')
  async requestReset(@Body() body: unknown) {
    const data = parse(emailRequestSchema, body);
    await this.sessions.requestLink(data.email, 'reset', data.locale);
    return { ok: true };
  }
  @Post('verify')
  async verify(@Body() body: unknown) {
    await this.sessions.verify(parse(verificationSchema, body).token);
    return { ok: true };
  }
  @Post('reset')
  async reset(@Body() body: unknown) {
    const data = parse(resetPasswordSchema, body);
    await this.sessions.reset(data.token, data.password);
    return { ok: true };
  }
}
