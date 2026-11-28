"use client";

import Link from "next/link";
import { useState } from "react";
import type { Product } from "@/data/products";

export function ProductCard({ product }: { product: Product }) {
  const [saved, setSaved] = useState(false);

  return (
    <article className="product-card">
      <Link href={`/products/${product.slug}`}>
        <img src={product.image} alt={product.name} width={400} height={300} />
      </Link>
      <div className="product-card__body">
        <h3 className="product-card__name">
          <Link href={`/products/${product.slug}`}>{product.name}</Link>
        </h3>
        <p className="product-card__price">€{product.price}</p>
        {/* ariamend-seed: button-name icon-only wishlist toggle, repeated on every card */}
        <button
          type="button"
          className="icon-button product-card__wishlist"
          aria-pressed={saved}
          onClick={() => setSaved(!saved)}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill={saved ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0 1 12 6a5.5 5.5 0 0 1 9.5 6c-2.5 4.5-9.5 9-9.5 9z" />
          </svg>
        </button>
      </div>
    </article>
  );
}
