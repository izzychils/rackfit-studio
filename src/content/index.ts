import { Catalog } from '../domain/catalog/catalog.ts';
import { accessories, bottoms, shoes } from './more.ts';
import { tops } from './tops.ts';

/**
 * The catalogue for this deployment. It is parsed on load, so a bad product
 * fails the build instead of reaching a shopper. Swapping this module for a
 * database or a seller feed does not touch the rest of the app.
 */
export const catalog = new Catalog([...tops, ...bottoms, ...shoes, ...accessories]);
