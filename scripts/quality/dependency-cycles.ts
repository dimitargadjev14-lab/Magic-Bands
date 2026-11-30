import { posix } from 'node:path';
import { sourceReferences } from './imports';

type Source = { path: string; content: string };
function referencePath(path: string, reference: string) {
  if (reference.startsWith('.')) return posix.join(posix.dirname(path), reference);
  if (reference.startsWith('@/')) return `apps/web/src/${reference.slice(2)}`;
  if (reference.startsWith('@magic/')) return `packages/${reference.slice(7)}/src/index`;
  return reference;
}

/** Include type imports: even type-only cycles couple module boundaries. */
export function dependencyCycleErrors(files: Source[]): string[] {
  const sources = files.filter(({ path }) => !/\.(test|spec)\.tsx?$/.test(path));
  const paths = new Set(sources.map(({ path }) => path));
  const graph = new Map(
    sources.map(({ path, content }) => [
      path,
      sourceReferences(content).imports.flatMap((reference) => {
        const base = referencePath(path, reference).replace(/\.js$/, '');
        const target = [
          base,
          `${base}.ts`,
          `${base}.tsx`,
          `${base}/index.ts`,
          `${base}/index.tsx`,
        ].find((candidate) => paths.has(candidate));
        return target ? [target] : [];
      }),
    ]),
  );
  const visited = new Set<string>();
  const active: string[] = [];
  const errors: string[] = [];
  function visit(path: string) {
    const start = active.indexOf(path);
    if (start >= 0) {
      errors.push(`Dependency cycle: ${[...active.slice(start), path].join(' -> ')}`);
      return;
    }
    if (visited.has(path)) return;
    visited.add(path);
    active.push(path);
    for (const target of graph.get(path) as string[]) visit(target);
    active.pop();
  }
  for (const path of graph.keys()) visit(path);
  return errors;
}
