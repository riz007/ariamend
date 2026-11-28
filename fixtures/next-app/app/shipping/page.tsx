import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Shipping | Fieldnote Supply" };

export default function ShippingPage() {
  return (
    <div>
      <h1>Shipping</h1>
      <p>Orders leave the workshop within two working days.</p>

      <h2>Delivery times</h2>
      <ul>
        <li>Netherlands, Belgium and Germany: 1 to 3 days</li>
        <li>Rest of the EU: 3 to 6 days</li>
      </ul>

      <h2>Returns</h2>
      <p>
        Send unused items back within 30 days. <Link href="/">Back to the shop</Link>.
      </p>
    </div>
  );
}
