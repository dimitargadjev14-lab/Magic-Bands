import { z } from 'zod';

const liveConfig = z.object({
  ECONT_USERNAME: z.string().trim().min(1),
  ECONT_PASSWORD: z.string().min(1),
  ECONT_SENDER_NAME: z.string().trim().min(3),
  ECONT_SENDER_PHONE: z.string().regex(/^\+?[0-9]{9,15}$/),
  ECONT_SENDER_OFFICE_CODE: z.string().regex(/^[0-9]{4}$/),
});

export function econtConfig(env: Record<string, string | undefined>) {
  const mode = env.ECONT_MODE ?? 'demo';
  if (env.APP_ENV === 'staging' && mode !== 'demo') throw new Error('STAGING_REQUIRES_DEMO_ECONT');
  if (mode === 'demo' && env.APP_ENV !== 'production') {
    return {
      mode: 'demo' as const,
      baseUrl: 'https://demo.econt.com/ee/services/',
      username: 'iasp-dev',
      password: '1Asp-dev',
      sender: { name: 'Тест Подател', phones: ['0888888888'] },
      senderOfficeCode: '1171',
    };
  }
  if (mode !== 'production') throw new Error('ECONT_MODE_INVALID');
  const result = liveConfig.safeParse(env);
  if (!result.success) throw new Error('ECONT_CONFIGURATION_REQUIRED');
  const config = result.data;
  return {
    mode: 'production' as const,
    baseUrl: 'https://ee.econt.com/services/',
    username: config.ECONT_USERNAME,
    password: config.ECONT_PASSWORD,
    sender: { name: config.ECONT_SENDER_NAME, phones: [config.ECONT_SENDER_PHONE] },
    senderOfficeCode: config.ECONT_SENDER_OFFICE_CODE,
  };
}
