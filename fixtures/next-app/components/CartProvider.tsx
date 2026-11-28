"use client";

import { createContext, type ReactNode, useContext, useMemo, useState } from "react";

export interface CartLine {
  slug: string;
  name: string;
  price: number;
  quantity: number;
}

interface Cart {
  lines: CartLine[];
  open: boolean;
  setOpen: (open: boolean) => void;
  add: (product: { slug: string; name: string; price: number }) => void;
}

const CartContext = createContext<Cart | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);

  const cart = useMemo<Cart>(
    () => ({
      lines,
      open,
      setOpen,
      add(product) {
        setLines((current) => {
          const existing = current.find((line) => line.slug === product.slug);
          if (existing) {
            return current.map((line) => (line === existing ? { ...line, quantity: line.quantity + 1 } : line));
          }
          return [...current, { ...product, quantity: 1 }];
        });
        setOpen(true);
      },
    }),
    [lines, open],
  );

  return <CartContext value={cart}>{children}</CartContext>;
}

export function useCart(): Cart {
  const cart = useContext(CartContext);
  if (!cart) throw new Error("useCart must be used inside CartProvider");
  return cart;
}
