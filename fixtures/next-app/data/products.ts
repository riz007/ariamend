import products from "./products.json";

export interface Product {
  slug: string;
  name: string;
  price: number;
  wasPrice?: number;
  image: string;
  description: string;
  specs: string[][];
}

export const allProducts: Product[] = products;

export function findProduct(slug: string): Product | undefined {
  return allProducts.find((product) => product.slug === slug);
}
