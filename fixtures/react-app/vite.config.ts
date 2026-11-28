import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // The fixture is scanned in CI with no network.
  server: { open: false },
});
