import bgCommon from './messages/bg/common.json';
import bgCatalog from './messages/bg/catalog.json';
import enCommon from './messages/en/common.json';
import enCatalog from './messages/en/catalog.json';

export function createResources() {
  return {
    bg: { common: { ...bgCommon }, catalog: { ...bgCatalog } },
    en: { common: { ...enCommon }, catalog: { ...enCatalog } },
  };
}
