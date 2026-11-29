import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { sourceFiles } from './source-files';

test('walks source files while ignoring generated output, dependencies and declarations', () => {
  const root = mkdtempSync(join(tmpdir(), 'magic-quality-'));
  try {
    mkdirSync(join(root, 'src'));
    mkdirSync(join(root, 'node_modules'));
    writeFileSync(join(root, 'src', 'sample.ts'), 'export const value = 1;');
    writeFileSync(join(root, 'src', 'types.d.ts'), 'declare const value: number;');
    writeFileSync(join(root, 'node_modules', 'dependency.ts'), 'ignored');
    writeFileSync(join(root, 'README.md'), 'ignored');
    expect(sourceFiles(root)).toEqual([
      { path: join(root, 'src', 'sample.ts'), content: 'export const value = 1;' },
    ]);
  } finally {
    rmSync(root, { recursive: true });
  }
});
