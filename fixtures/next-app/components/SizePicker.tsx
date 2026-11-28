"use client";

import { useState } from "react";

export function SizePicker() {
  const [size, setSize] = useState("one");

  return (
    <div className="field">
      <span className="size-picker__label">Size</span>
      {/* ariamend-seed: select-name the visible "Size" text is not associated with the select */}
      <select value={size} onChange={(event) => setSize(event.target.value)} className="size-picker__select">
        <option value="one">One size</option>
        <option value="gift">Gift boxed</option>
      </select>
    </div>
  );
}
