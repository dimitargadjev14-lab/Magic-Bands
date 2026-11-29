import bgOrders from './messages/bg/orders.json';
import enOrders from './messages/en/orders.json';
import bgCart from './messages/bg/cart.json';
import bgCheckout from './messages/bg/checkout.json';
import enCheckout from './messages/en/checkout.json';
import enCart from './messages/en/cart.json';
import bgProducts from './messages/bg/products.json';
import enProducts from './messages/en/products.json';
import bgAdmin from './messages/bg/admin.json';
import enAdmin from './messages/en/admin.json';
import bgAuth from './messages/bg/auth.json';
import enAuth from './messages/en/auth.json';
import bgCommon from './messages/bg/common.json';
import bgCatalog from './messages/bg/catalog.json';
import enCommon from './messages/en/common.json';
import enCatalog from './messages/en/catalog.json';

export function createResources() {
  return {
    bg: {
      orders: { ...bgOrders },
      checkout: { ...bgCheckout },
      cart: { ...bgCart },
      products: { ...bgProducts },
      admin: { ...bgAdmin },
      auth: { ...bgAuth },
      common: { ...bgCommon },
      catalog: { ...bgCatalog },
    },
    en: {
      orders: { ...enOrders },
      checkout: { ...enCheckout },
      cart: { ...enCart },
      products: { ...enProducts },
      admin: { ...enAdmin },
      auth: { ...enAuth },
      common: { ...enCommon },
      catalog: { ...enCatalog },
    },
  };
}
