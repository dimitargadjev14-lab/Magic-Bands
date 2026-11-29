import { posix } from 'node:path';
import { sourceReferences } from './imports';

function resolveReference(path: string, reference: string) {
  if (reference.startsWith('@/')) return `apps/web/src/${reference.slice(2)}`;
  if (reference.startsWith('.')) return posix.normalize(posix.join(posix.dirname(path), reference));
  return reference;
}
function hasMisplacedTransport(path: string, ui: boolean, store: boolean, http: boolean) {
  return path.startsWith('apps/web/') && !ui && !store && http && !path.includes('/shared/api/');
}
export function architectureErrors(path: string, content: string): string[] {
  if (/\.(test|spec)\.tsx?$/.test(path)) return [];
  const { imports, http } = sourceReferences(content);
  const resolved = imports.map((reference) => resolveReference(path, reference));
  const failures: string[] = [];
  const add = (invalid: boolean, rule: string) => {
    if (invalid) failures.push(`${path}: ${rule}`);
  };
  const ui = /apps\/web\/(app\/|src\/features\/.+\/(components|screens)\/)/.test(path);
  const store = /apps\/web\/src\/features\/.+\/store\//.test(path);
  add(
    (ui || store) &&
      (http ||
        resolved.some((ref) => /(@magic\/api-client|\/(api|queries)\/|axios|firebase)/.test(ref))),
    'UI/store cannot access HTTP, repositories or queries',
  );
  add(hasMisplacedTransport(path, ui, store, http), 'HTTP transport belongs to shared/api');
  const feature = /\/features\/([^/]+)\//.exec(path)?.[1];
  for (const reference of resolved) {
    const target = /\/features\/([^/]+)\/(.+)/.exec(reference);
    add(
      Boolean(feature && target && target[1] !== feature && target[2] !== 'index'),
      'Use the public feature entry point',
    );
  }
  const application = path.includes('/application/');
  const controller = path.endsWith('.controller.ts');
  const domain = path.includes('/domain/');
  add(
    (application || controller || domain) &&
      resolved.some((ref) => ref.includes('/infrastructure/')),
    'Business layers cannot import infrastructure',
  );
  add(domain && imports.some((ref) => ref.startsWith('@nestjs/')), 'Domain cannot import NestJS');
  add(
    !path.includes('/infrastructure/') && imports.includes('@prisma/client'),
    'Prisma belongs to infrastructure',
  );
  add(/(?:^|\/)(utils|helpers|common.service)\.ts$/.test(path), 'Use a specific module name');
  return failures;
}
