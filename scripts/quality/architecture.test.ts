import { architectureErrors } from './architecture';
import { sourceReferences } from './imports';
import { fileSizeErrors } from './file-size';
import { foundationScenarios, manifestErrors } from './e2e-manifest';

const ui = 'apps/web/src/features/catalog/components/card.tsx';
test.each([
  ['apps/web/src/features/catalog/hooks/use-catalog.ts', 'fetch("/api")'],
  [ui, 'fetch("/api")'],
  [ui, 'window.fetch("/api")'],
  [ui, 'globalThis.fetch("/api")'],
  [ui, 'import client from "@magic/api-client"'],
  [ui, 'import x from "../api/catalog.repository"'],
  [ui, 'import x from "@/features/catalog/api/catalog.repository"'],
  [ui, 'import x from "../queries/catalog.query"'],
  [ui, 'import axios from "axios"'],
  [ui, 'const x = require("@magic/api-client")'],
  [ui, 'const x = import("@magic/api-client")'],
  ['apps/web/app/page.tsx', 'fetch("/api")'],
  ['apps/web/src/features/catalog/store/catalog.store.ts', 'fetch("/api")'],
  [ui, 'import x from "../../cart/store/cart.store"'],
  [ui, 'import x from "@/features/cart/store/cart.store"'],
  [
    'apps/api/src/modules/catalog/application/catalog.service.ts',
    'import x from "../infrastructure/db"',
  ],
  ['apps/api/src/modules/catalog/api/catalog.controller.ts', 'import x from "@prisma/client"'],
  ['apps/api/src/modules/catalog/domain/price.ts', 'import x from "@nestjs/common"'],
  ['apps/api/src/modules/catalog/domain/price.ts', 'import x from "../infrastructure/db"'],
  ['apps/web/src/utils.ts', 'export const x = 1'],
  [
    'apps/api/src/modules/orders/application/service.ts',
    'import x from "../../identity/public-module"',
  ],
  [
    'apps/api/src/modules/orders/application/service.ts',
    'import x from "../../identity/application/session.facade"',
  ],
  [
    'apps/api/src/modules/orders/application/service.ts',
    'import x from "../../checkout/public-infrastructure"',
  ],
])('rejects architecture violation in %s: %s', (path, source) => {
  expect(architectureErrors(path, source).length).toBeGreaterThan(0);
});
test.each([
  [ui, 'import x from "../../cart/index"'],
  [ui, 'import x from "@/features/cart"'],
  [ui, 'import type { Product } from "@magic/contracts"'],
  [ui, 'import x from "../hooks/use-catalog"'],
  ['apps/api/src/infrastructure/database.ts', 'import x from "@prisma/client"'],
  ['apps/web/src/features/catalog/card.test.ts', 'fetch("/api")'],
  ['apps/web/src/shared/api/browser-client.ts', 'globalThis.fetch("/api")'],
  ['packages/api-client/src/index.ts', 'fetch("/api")'],
  ['apps/api/src/modules/orders/orders.module.ts', 'import x from "../identity/public-module"'],
  ['apps/api/src/modules/orders/application/service.ts', 'import x from "../../identity/public"'],
  [
    'apps/api/src/modules/orders/infrastructure/store.ts',
    'import x from "../../checkout/public-infrastructure"',
  ],
  ['apps/api/src/modules/orders/application/service.ts', 'import x from "./order.store"'],
])('allows valid dependency in %s', (path, source) => {
  expect(architectureErrors(path, source)).toEqual([]);
});
test('AST inspection handles imports, exports, dynamic literals and unrelated calls', () => {
  expect(
    sourceReferences(
      'export * from "module"; export const x = 1; f(); require(); import(variable); require("pkg");',
    ),
  ).toEqual({ imports: ['module', 'pkg'], http: false });
  expect(sourceReferences('const x = new XMLHttpRequest();')).toEqual({ imports: [], http: true });
  expect(sourceReferences('function f() { return "fetch"; }')).toEqual({
    imports: [],
    http: false,
  });
});
test('file sizes enforce role limits and default fallback', () => {
  expect(fileSizeErrors(ui, 'line\n'.repeat(200))).toEqual([]);
  expect(fileSizeErrors(ui, 'line\n'.repeat(201))).toHaveLength(1);
  expect(fileSizeErrors('other.ts', 'line\n'.repeat(251))).toHaveLength(1);
  expect(fileSizeErrors('feature.test.ts', 'line\n'.repeat(500))).toEqual([]);
});
test('manifest requires every implemented foundation workflow', () => {
  expect(manifestErrors('')).toHaveLength(foundationScenarios.length);
  expect(manifestErrors(foundationScenarios.map((id) => `@${id}`).join(' '))).toEqual([]);
});

test('application facades and use cases retain the service size limit', () => {
  for (const name of ['feature.facade.ts', 'feature.use-cases.ts']) {
    expect(
      fileSizeErrors('apps/api/src/modules/example/application/' + name, 'line\n'.repeat(221)),
    ).toHaveLength(1);
  }
});
