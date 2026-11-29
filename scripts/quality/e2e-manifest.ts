export const foundationScenarios = [
  'catalog-real-database',
  'catalog-filter',
  'catalog-recovery',
  'catalog-keyboard',
  'language-switch',
  'language-persistence',
  'language-fallback',
  'storefront-navigation',
  'storefront-states',
  'auth-lifecycle',
  'auth-language-recovery',
  'admin-roles',
  'admin-settings',
  'product-management',
  'product-permissions',
  'cart-recovery',
  'customizer-cart',
];
export function manifestErrors(specs: string): string[] {
  return foundationScenarios
    .filter((id) => !specs.includes(`@${id}`))
    .map((id) => `Missing E2E scenario: ${id}`);
}
