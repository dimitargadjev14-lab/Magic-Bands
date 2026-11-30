import { dependencyCycleErrors } from './dependency-cycles';

test('detects cycles through relative imports, directory barrels, aliases and re-exports', () => {
  const errors = dependencyCycleErrors([
    { path: 'apps/web/src/features/a/index.ts', content: 'export * from "./card"' },
    { path: 'apps/web/src/features/a/card.tsx', content: 'import "@/features/b"' },
    { path: 'apps/web/src/features/b/index.tsx', content: 'import "../a/index.js"' },
  ]);
  expect(errors).toEqual([
    'Dependency cycle: apps/web/src/features/a/index.ts -> apps/web/src/features/a/card.tsx -> apps/web/src/features/b/index.tsx -> apps/web/src/features/a/index.ts',
  ]);
});
test('checks workspace packages, dynamic imports, explicit extensions and self imports', () => {
  expect(
    dependencyCycleErrors([
      { path: 'packages/contracts/src/index.ts', content: 'export * from "./value.ts"' },
      { path: 'packages/contracts/src/value.ts', content: 'import("@magic/contracts")' },
      { path: 'self.ts', content: 'require("./self")' },
    ]),
  ).toEqual([
    'Dependency cycle: packages/contracts/src/index.ts -> packages/contracts/src/value.ts -> packages/contracts/src/index.ts',
    'Dependency cycle: self.ts -> self.ts',
  ]);
});
test('allows shared acyclic dependencies, external packages and ignores test back-edges', () => {
  expect(
    dependencyCycleErrors([
      { path: 'a.ts', content: 'import "./b"; import "./c"; import "./a.test"; import "react"' },
      { path: 'b.ts', content: 'import "./c"' },
      { path: 'c.ts', content: 'export const value = 1' },
      { path: 'a.test.ts', content: 'import "./a"' },
    ]),
  ).toEqual([]);
  expect(dependencyCycleErrors([])).toEqual([]);
});
