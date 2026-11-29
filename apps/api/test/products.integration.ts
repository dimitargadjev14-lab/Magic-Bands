import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';
import { DatabaseService } from '../src/infrastructure/database.service';
import { bootstrap } from '../src/bootstrap';
import { tokenDigest } from '../src/modules/identity/application/session-token';
import { productInput } from '../../../test/fixtures/product';

const url =
  process.env.TEST_DATABASE_URL ?? 'postgresql://magic:magic_test@127.0.0.1:55433/magic_bands_test';
const target = new URL(url);
assert.equal(target.pathname, '/magic_bands_test');
assert.ok(['localhost', '127.0.0.1'].includes(target.hostname));
process.env.DATABASE_URL = url;
process.env.WEB_ORIGIN = 'http://localhost:3100';
process.env.MEDIA_BUCKET = 'magic-media-test';
void test('real product CRUD, revision conflicts, media decoding/S3 persistence and independent API permissions', async () => {
  execFileSync('pnpm', ['exec', 'prisma', 'migrate', 'deploy'], {
    env: process.env,
    stdio: 'inherit',
  });
  const db = new DatabaseService();
  await db.$connect();
  const app = await bootstrap(0, 'http://localhost:3100');
  try {
    await db.productVariant.deleteMany();
    await db.product.deleteMany();
    const account = await db.customer.create({
      data: {
        email: 'product-admin-' + Date.now() + '@example.test',
        passwordHash: 'test-only',
        role: 'admin',
        verifiedAt: new Date(),
      },
    });
    const token = 'f'.repeat(64);
    await db.session.deleteMany({ where: { tokenHash: tokenDigest(token) } });
    await db.session.create({
      data: {
        tokenHash: tokenDigest(token),
        customerId: account.id,
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    const headers = { Cookie: 'magic_session=' + token, Origin: 'http://localhost:3100' };
    const base = await app.getUrl();
    const write = (path: string, method: string, data: unknown) =>
      fetch(base + path, {
        method,
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
    assert.equal((await fetch(base + '/admin/products')).status, 401);
    const raw = await sharp({
      create: { width: 1700, height: 40, channels: 3, background: 'purple' },
    })
      .png()
      .toBuffer();
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(raw)], { type: 'image/png' }), 'bracelet.png');
    const upload = await fetch(base + '/admin/media', { method: 'POST', headers, body: form });
    const uploaded = await upload.json();
    assert.equal(upload.status, 201, JSON.stringify(uploaded));
    const imageId = uploaded.id as string;
    assert.ok(imageId);
    const image = await fetch(base + '/media/' + imageId);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/webp');
    const imageMeta = await sharp(Buffer.from(await image.arrayBuffer())).metadata();
    assert.equal(imageMeta.width, 1600);
    const invalid = new FormData();
    invalid.append('file', new Blob(['bad'], { type: 'image/png' }), 'bad.png');
    assert.equal(
      (await fetch(base + '/admin/media', { method: 'POST', headers, body: invalid })).status,
      400,
    );
    const product = { ...productInput, images: [imageId] };
    const created = await write('/admin/products', 'POST', product);
    assert.equal(created.status, 201);
    const saved = await created.json();
    assert.equal(saved.variants[0].sku, 'TEST-20');
    const publicList = await (await fetch(base + '/products')).json();
    assert.equal(publicList[0].imageId, imageId);
    assert.equal((await fetch(base + '/products/' + saved.id)).status, 200);
    assert.equal((await write('/admin/products', 'POST', product)).status, 409);
    assert.equal(
      (await write('/admin/products', 'POST', { ...product, role: 'superadmin' })).status,
      400,
    );
    assert.equal(
      (
        await write('/admin/products', 'POST', {
          ...product,
          images: ['00000000-0000-4000-8000-000000009999'],
        })
      ).status,
      400,
    );
    const updates = await Promise.all([
      write('/admin/products/' + saved.id, 'PATCH', { revision: 0, product }),
      write('/admin/products/' + saved.id, 'PATCH', { revision: 0, product }),
    ]);
    assert.deepEqual(updates.map((r) => r.status).sort(), [200, 409]);
    const replacement = {
      ...product,
      variants: [
        {
          sku: 'REPLACED',
          names: { bg: 'Нов', en: 'New' },
          priceCents: 200,
          fulfillment: 'made_to_order',
          stock: null,
        },
      ],
    };
    assert.equal(
      (await write('/admin/products/' + saved.id, 'PATCH', { revision: 1, product: replacement }))
        .status,
      200,
    );
    assert.equal(
      (await db.productVariant.findUniqueOrThrow({ where: { sku: 'TEST-20' } })).active,
      false,
    );
    assert.equal(
      (await write('/admin/products/' + saved.id + '/archive', 'POST', { revision: 2 })).status,
      201,
    );
    assert.equal((await fetch(base + '/products/' + saved.id)).status, 404);
    assert.deepEqual(await (await fetch(base + '/products')).json(), []);
    const list = await fetch(base + '/admin/products', { headers });
    assert.equal(list.headers.get('cache-control'), 'no-store');
    assert.equal((await list.json())[0].active, false);
    const draft = {
      ...product,
      active: false,
      variants: [
        {
          sku: 'CUSTOM',
          names: { bg: 'По избор', en: 'Custom' },
          priceCents: null,
          fulfillment: 'unspecified',
          stock: null,
        },
      ],
    };
    const draftResponse = await write('/admin/products', 'POST', draft);
    assert.equal(draftResponse.status, 201);
    assert.equal((await write('/admin/products', 'POST', { ...draft, active: true })).status, 400);
    await db.customer.update({ where: { id: account.id }, data: { role: 'customer' } });
    assert.equal((await fetch(base + '/admin/products', { headers })).status, 403);
    assert.equal((await write('/admin/products', 'POST', product)).status, 403);
    assert.equal(
      (await write('/admin/products/' + saved.id, 'PATCH', { revision: 3, product })).status,
      403,
    );
    assert.equal(
      (await write('/admin/products/' + saved.id + '/archive', 'POST', { revision: 3 })).status,
      403,
    );
    const denied = new FormData();
    denied.append('file', new Blob([new Uint8Array(raw)], { type: 'image/png' }), 'photo.png');
    assert.equal(
      (await fetch(base + '/admin/media', { method: 'POST', headers, body: denied })).status,
      403,
    );
  } finally {
    await app.close();
    await db.$disconnect();
  }
});
