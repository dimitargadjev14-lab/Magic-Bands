jest.mock('./source-files', () => ({ sourceFiles: jest.fn() }));
import { sourceFiles } from './source-files';
import { checkQuality } from './check';
import { foundationScenarios } from './e2e-manifest';
test('aggregates architecture, size and E2E manifest checks', () => {
  jest.mocked(sourceFiles).mockReturnValue([
    { path: 'e2e/catalog.spec.ts', content: foundationScenarios.map((id) => `@${id}`).join(' ') },
    { path: 'apps/web/app/page.tsx', content: 'fetch("/api")' },
  ]);
  expect(checkQuality('.')).toEqual([expect.stringContaining('UI/store cannot')]);
});
test('quality gate fails for a dependency cycle even when all workflow IDs exist', () => {
  jest.mocked(sourceFiles).mockReturnValue([
    { path: 'e2e/catalog.spec.ts', content: foundationScenarios.map((id) => `@${id}`).join(' ') },
    { path: 'a.ts', content: 'import "./b"' },
    { path: 'b.ts', content: 'export * from "./a"' },
  ]);
  expect(checkQuality('.')).toEqual(['Dependency cycle: a.ts -> b.ts -> a.ts']);
});
