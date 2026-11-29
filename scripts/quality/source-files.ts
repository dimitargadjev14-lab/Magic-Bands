import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ignored = new Set([
  'node_modules',
  '.git',
  '.next',
  'dist',
  'coverage',
  '.turbo',
  'test-results',
  'playwright-report',
]);
export function sourceFiles(root: string): { path: string; content: string }[] {
  return readdirSync(root, { withFileTypes: true }).flatMap((entry) => {
    const path = join(root, entry.name);
    if (entry.isDirectory()) return ignored.has(entry.name) ? [] : sourceFiles(path);
    if (!/\.(ts|tsx)$/.test(path) || path.endsWith('.d.ts')) return [];
    return [
      {
        path: path.replaceAll('\\', '/').replace(/^\.\//, ''),
        content: readFileSync(path, 'utf8'),
      },
    ];
  });
}
