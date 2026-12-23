import type { PicturePiece } from './feed.ts';
import { productSchema, type Category, type Colorway, type Product, type ProductInput, type SizeSpec } from './schema.ts';

/** A product, colour and size resolved against the catalogue. */
export interface Selection {
  product: Product;
  colorway: Colorway;
  size: SizeSpec;
}

export interface SelectionIds {
  productId: string;
  colorId: string;
  sizeId: string;
}

/** Stable identity of one colour of one product, e.g. "halo-bomber.lilac". */
export type VariantId = `${string}.${string}`;

export const toVariantId = (productId: string, colorId: string): VariantId => `${productId}.${colorId}`;

export class Catalog {
  /** Pieces with a 3D shape. The studio only ever uses these. */
  readonly products: readonly Product[];
  /** Pieces the seller added that only have pictures. */
  readonly extras: readonly PicturePiece[];
  readonly #byId: ReadonlyMap<string, Product>;

  constructor(products: readonly Product[], extras: readonly PicturePiece[] = []) {
    this.products = products;
    this.extras = extras;
    this.#byId = new Map(this.products.map((p) => [p.id, p]));
    if (this.#byId.size !== this.products.length) throw new Error('Catalog has duplicate product ids');
  }

  /** Checks hand-written products, so a bad one fails the build. */
  static parse(input: readonly ProductInput[]): Catalog {
    return new Catalog(input.map((p) => productSchema.parse(p)));
  }

  find(productId: string): Product | undefined {
    return this.#byId.get(productId);
  }

  inCategory(category: Category): Product[] {
    return this.products.filter((p) => p.category === category);
  }

  findVariant(variantId: string): { product: Product; colorway: Colorway } | undefined {
    const [productId = '', colorId = '', ...rest] = variantId.split('.');
    if (rest.length > 0) return undefined;
    const product = this.find(productId);
    const colorway = product?.colorways.find((c) => c.id === colorId);
    return product && colorway ? { product, colorway } : undefined;
  }

  /**
   * Turns ids of unknown quality (a URL, saved state) into a valid selection.
   * An unknown colour or size falls back to the product default; an unknown
   * product returns undefined, because there is nothing honest to show.
   */
  resolve(ids: { productId: string } & Partial<SelectionIds>): Selection | undefined {
    const product = this.find(ids.productId);
    if (!product) return undefined;
    const colorway =
      product.colorways.find((c) => c.id === ids.colorId) ?? product.colorways.find((c) => c.available) ?? product.colorways[0];
    const size = product.sizes.find((s) => s.id === ids.sizeId) ?? product.sizes.find((s) => s.id === product.defaultSizeId);
    return colorway && size ? { product, colorway, size } : undefined;
  }
}
