"use client";

import { useState } from "react";

export function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [done, setDone] = useState(false);

  return (
    <section className="newsletter" aria-labelledby="newsletter-title">
      <h2 id="newsletter-title">Trail notes, once a month</h2>
      {done ? (
        <p role="status">Thanks. Check your inbox to confirm.</p>
      ) : (
        <form
          className="newsletter__form"
          onSubmit={(event) => {
            event.preventDefault();
            setDone(true);
          }}
        >
          {/* ariamend-seed: label email input with no label, placeholder or aria-label */}
          <input
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="newsletter__input"
            type="email"
            name="email"
            autoComplete="email"
            required
          />
          <button type="submit" className="button">
            Subscribe
          </button>
        </form>
      )}
    </section>
  );
}
