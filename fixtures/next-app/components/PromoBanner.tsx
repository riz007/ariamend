import Link from "next/link";

export function PromoBanner() {
  return (
    <section className="promo" aria-labelledby="promo-title">
      <div>
        <h2 id="promo-title">The autumn field kit</h2>
        <p>A day pack, a mug and a notebook. Everything for a long walk.</p>
      </div>
      {/* ariamend-seed: link-name arrow-only link to the featured product */}
      <Link href="/products/canvas-pack" className="icon-button promo__link">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </Link>
    </section>
  );
}
