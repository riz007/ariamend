"use client";

import Link from "next/link";
import { useCart } from "./CartProvider";

export function CartDrawer() {
  const { lines, open, setOpen } = useCart();
  if (!open) return null;
  const total = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);

  return (
    <div
      className="cart-backdrop"
      onClick={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <div className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-drawer-title">
        <div className="cart-drawer__header">
          <h2 id="cart-drawer-title" className="cart-drawer__title">
            Your cart
          </h2>
          {/* ariamend-seed: button-name icon-only close button */}
          <button type="button" className="icon-button cart-drawer__close" onClick={() => setOpen(false)}>
            <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {lines.length === 0 ? (
          <p>Your cart is empty.</p>
        ) : (
          <ul className="cart-drawer__lines">
            {lines.map((line) => (
              <li key={line.slug}>
                <span>
                  {line.quantity} × {line.name}
                </span>
                <span>€{line.price * line.quantity}</span>
              </li>
            ))}
          </ul>
        )}

        <p className="cart-drawer__total">Total: €{total}</p>
        <Link href="/checkout" className="button" onClick={() => setOpen(false)}>
          Checkout
        </Link>
      </div>
    </div>
  );
}
