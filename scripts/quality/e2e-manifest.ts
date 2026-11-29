export const foundationScenarios = [
  'catalog-real-database',
  'catalog-filter',
  'catalog-recovery',
  'catalog-keyboard',
  'language-switch',
  'language-persistence',
  'language-fallback',
];
export function manifestErrors(specs: string): string[] {
  return foundationScenarios
    .filter((id) => !specs.includes(`@${id}`))
    .map((id) => `Missing E2E scenario: ${id}`);
}
