import { NewsletterForm } from "@/components/NewsletterForm";
import { ProductCard } from "@/components/ProductCard";
import { PromoBanner } from "@/components/PromoBanner";
import { allProducts } from "@/data/products";

export default function HomePage() {
  return (
    <div>
      <h1>Gear for long walks</h1>
      <PromoBanner />

      <h2>Shop</h2>
      <div className="product-grid">
        {allProducts.map((product) => (
          <ProductCard key={product.slug} product={product} />
        ))}
      </div>

      <NewsletterForm />
    </div>
  );
}
