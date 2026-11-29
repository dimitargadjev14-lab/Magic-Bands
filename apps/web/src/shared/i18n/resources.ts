import bgAuth from './messages/bg/auth.json';
import enAuth from './messages/en/auth.json';
import bgCommon from './messages/bg/common.json';
import bgCatalog from './messages/bg/catalog.json';
import enCommon from './messages/en/common.json';
import enCatalog from './messages/en/catalog.json';

export function createResources() {
  return {
    bg: { auth: { ...bgAuth }, common: { ...bgCommon }, catalog: { ...bgCatalog } },
    en: { auth: { ...enAuth }, common: { ...enCommon }, catalog: { ...enCatalog } },
  };
}
