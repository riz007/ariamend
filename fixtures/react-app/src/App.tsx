import { useEffect } from "react";
import { CartButton } from "./components/CartButton";
import { CartDrawer } from "./components/CartDrawer";
import { CartProvider } from "./components/CartProvider";
import { findProduct } from "./data/products";
import { CheckoutPage } from "./pages/CheckoutPage";
import { HomePage } from "./pages/HomePage";
import { ProductPage } from "./pages/ProductPage";
import { ShippingPage } from "./pages/ShippingPage";

// Links are plain anchors and each page is a full load: the fixture needs no router, and Vite's dev
// server answers every path with index.html.
function route(path: string) {
  if (path === "/") return { title: "Fieldnote Supply", page: <HomePage /> };
  if (path === "/shipping") return { title: "Shipping | Fieldnote Supply", page: <ShippingPage /> };
  if (path === "/checkout") return { title: "Checkout | Fieldnote Supply", page: <CheckoutPage /> };
  const product = path.startsWith("/products/") ? findProduct(path.slice("/products/".length)) : undefined;
  if (product) return { title: `${product.name} | Fieldnote Supply`, page: <ProductPage product={product} /> };
  return { title: "Not found | Fieldnote Supply", page: <h1>Page not found</h1> };
}

export function App() {
  const { title, page } = route(window.location.pathname);
  useEffect(() => {
    document.title = title;
  }, [title]);

  return (
    <CartProvider>
      <header className="site-header">
        <div className="container site-header__inner">
          <a href="/" className="site-header__brand">
            Fieldnote Supply
          </a>
          <nav aria-label="Main" className="site-nav">
            <a href="/">Shop</a>
            <a href="/shipping">Shipping</a>
            <a href="/checkout">Checkout</a>
          </nav>
          <CartButton />
        </div>
      </header>

      <main className="container">{page}</main>

      <footer className="site-footer">
        <div className="container">
          <p className="muted">Fieldnote Supply is a fixture shop. Nothing here is for sale.</p>
        </div>
      </footer>

      <CartDrawer />
    </CartProvider>
  );
}
