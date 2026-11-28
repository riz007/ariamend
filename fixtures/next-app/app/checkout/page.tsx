"use client";

import { type FormEvent, useState } from "react";

const empty = { email: "", name: "", address: "" };

export default function CheckoutPage() {
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState(empty);
  const [giftWrap, setGiftWrap] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  function submit(event: FormEvent) {
    event.preventDefault();
    const next = {
      email: form.email.includes("@") ? "" : "Enter your email address.",
      name: form.name.trim() ? "" : "Enter your full name.",
      address: form.address.trim() ? "" : "Enter a delivery address.",
    };
    setErrors(next);
    setSubmitted(!next.email && !next.name && !next.address);
  }

  if (submitted) {
    return (
      <div className="checkout">
        <h1>Checkout</h1>
        <p role="status">Details saved. This fixture stops here: there is no payment step.</p>
      </div>
    );
  }

  return (
    <div className="checkout">
      <h1>Checkout</h1>
      <form noValidate onSubmit={submit}>
        <div className="field">
          <label htmlFor="checkout-email">Email</label>
          <input
            id="checkout-email"
            value={form.email}
            onChange={(event) => setForm({ ...form, email: event.target.value })}
            type="email"
            autoComplete="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "checkout-email-error" : undefined}
          />
          {/* ariamend-seed: color-contrast error text colour is too light on white, on all three fields */}
          {errors.email ? (
            <p id="checkout-email-error" className="field-error">
              {errors.email}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="checkout-name">Full name</label>
          <input
            id="checkout-name"
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            type="text"
            autoComplete="name"
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "checkout-name-error" : undefined}
          />
          {errors.name ? (
            <p id="checkout-name-error" className="field-error">
              {errors.name}
            </p>
          ) : null}
        </div>

        <div className="field">
          <label htmlFor="checkout-address">Delivery address</label>
          <input
            id="checkout-address"
            value={form.address}
            onChange={(event) => setForm({ ...form, address: event.target.value })}
            type="text"
            autoComplete="street-address"
            aria-invalid={!!errors.address}
            aria-describedby={errors.address ? "checkout-address-error" : undefined}
          />
          {errors.address ? (
            <p id="checkout-address-error" className="field-error">
              {errors.address}
            </p>
          ) : null}
        </div>

        {/* ariamend-seed: aria-required-attr custom checkbox never exposes aria-checked */}
        <div
          className="gift-wrap"
          role="checkbox"
          tabIndex={0}
          onClick={() => setGiftWrap(!giftWrap)}
          onKeyDown={(event) => {
            if (event.key === " ") {
              event.preventDefault();
              setGiftWrap(!giftWrap);
            }
          }}
        >
          <span className={giftWrap ? "gift-wrap__box gift-wrap__box--on" : "gift-wrap__box"} aria-hidden="true" />
          Add gift wrap (€3)
        </div>

        <button type="submit" className="button">
          Continue
        </button>
      </form>
    </div>
  );
}
