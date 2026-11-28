"use client";

import type { Product } from "@/data/products";
import { useCart } from "./CartProvider";

export function AddToCart({ product }: { product: Product }) {
  const { add } = useCart();
  return (
    <button type="button" className="button" onClick={() => add(product)}>
      Add to cart
    </button>
  );
}
