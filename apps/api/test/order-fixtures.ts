import { fixtureId } from '../../../test/fixtures/identity';
import type { DatabaseService } from '../src/infrastructure/database.service';
import { tokenDigest } from '../src/modules/identity/application/session-token';
import { orderRow } from '../../../test/fixtures/checkout';
export async function orderFixtures(db: DatabaseService, project: string, customerId: string) {
  for (let i = 0; i < 12; i++) {
    await db.shopOrder.create({
      data: {
        ...orderRow,
        number: undefined,
        id: fixtureId(`${project}:order:${i}`),
        quoteId: fixtureId(`${project}:quote:${i}`),
        accessHash: tokenDigest(fixtureId(`${project}:key:${i}`)),
        customerId,
        reserved: [],
        tracking: undefined,
        input: {
          ...orderRow.input,
          contact: { ...orderRow.input.contact, email: `orders-${project}@example.test` },
        },
      },
    });
  }
}
