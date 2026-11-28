import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { CartButton } from "@/components/CartButton";
import { CartDrawer } from "@/components/CartDrawer";
import { CartProvider } from "@/components/CartProvider";
import "./globals.css";

export const metadata: Metadata = { title: "Fieldnote Supply" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <CartProvider>
          <header className="site-header">
            <div className="container site-header__inner">
              <Link href="/" className="site-header__brand">
                Fieldnote Supply
              </Link>
              <nav aria-label="Main" className="site-nav">
                <Link href="/">Shop</Link>
                <Link href="/shipping">Shipping</Link>
                <Link href="/checkout">Checkout</Link>
              </nav>
              <CartButton />
            </div>
          </header>

          <main className="container">{children}</main>

          <footer className="site-footer">
            <div className="container">
              <p className="muted">Fieldnote Supply is a fixture shop. Nothing here is for sale.</p>
            </div>
          </footer>

          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
