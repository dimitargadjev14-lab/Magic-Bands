import { scenarioStartedAt } from './test';
import { expect } from '@playwright/test';
import type { APIRequestContext } from '@playwright/test';
export async function mailLink(request: APIRequestContext, email: string, mode: string) {
  let link = '';
  await expect
    .poll(
      async () => {
        const response = await request.get(
          `http://localhost:8025/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`,
        );
        const data = (await response.json()) as { messages: { ID: string; Created: string }[] };
        for (const message of data.messages) {
          if (Date.parse(message.Created) < scenarioStartedAt) continue;
          const detail = (await (
            await request.get(`http://localhost:8025/api/v1/message/${message.ID}`)
          ).json()) as { Text: string };
          const match = detail.Text.match(/http:\/\/localhost:3100\/account\?mode=[^\s]+/);
          if (match && match[0].includes(`mode=${mode}`)) {
            link = match[0];
            return true;
          }
        }
        return false;
      },
      { timeout: 30000 },
    )
    .toBe(true);
  return link;
}
