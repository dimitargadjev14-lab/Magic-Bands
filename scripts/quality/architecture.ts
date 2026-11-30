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
function backendModuleErrors(path: string, references: string[]) {
  const module = /apps\/api\/src\/modules\/([^/]+)\//.exec(path)?.[1];
  const failures: string[] = [];
  for (const reference of references) {
    const target = /apps\/api\/src\/modules\/([^/]+)\/(.+)/.exec(reference);
    if (!module || !target || target[1] === module) continue;
    if (!['public', 'public-infrastructure', 'public-module'].includes(target[2] as string))
      failures.push(`${path}: Use the public backend module interface`);
    if (target[2] === 'public-module' && !path.endsWith('.module.ts'))
      failures.push(`${path}: Module composition belongs to module wiring`);
    if (target[2] === 'public-infrastructure' && !path.includes('/infrastructure/'))
      failures.push(`${path}: Only infrastructure can use transactional infrastructure interfaces`);
  }
  return failures;
}
export function architectureErrors(path: string, content: string): string[] {
  if (/\.(test|spec)\.tsx?$/.test(path)) return [];
  const { imports, http } = sourceReferences(content);
  const resolved = imports.map((reference) => resolveReference(path, reference));
  const failures: string[] = backendModuleErrors(path, resolved);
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
