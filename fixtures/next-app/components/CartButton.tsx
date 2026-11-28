"use client";

import { useCart } from "./CartProvider";

export function CartButton() {
  const { lines, setOpen } = useCart();
  const count = lines.reduce((sum, line) => sum + line.quantity, 0);
  return (
    <button type="button" className="button" onClick={() => setOpen(true)}>
      Cart ({count})
    </button>
  );
}
