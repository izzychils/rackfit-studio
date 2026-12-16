import { Catalog } from '../domain/catalog/catalog.ts';
import { accessories } from './products/accessories.ts';
import { jersey } from './products/jersey.ts';
import { knitwear } from './products/knitwear.ts';
import { outerwear } from './products/outerwear.ts';
import { shirts } from './products/shirts.ts';
import { shoes } from './products/shoes.ts';
import { skirtProducts, trouserProducts } from './products/trousers.ts';

/**
 * The catalogue for this deployment. It is parsed on load, so a bad product
 * fails the build instead of reaching a shopper. Swapping this module for a
 * database or a seller feed does not touch the rest of the app.
 */
export const catalog = new Catalog([
  ...[...outerwear, ...shirts, ...jersey, ...knitwear].sort((a, b) => Number(b.hero) - Number(a.hero)),
  ...trouserProducts,
  ...skirtProducts,
  ...shoes,
  ...accessories,
]);
