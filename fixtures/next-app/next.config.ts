import type { NextConfig } from "next";

const config: NextConfig = {
  // The fixture is scanned in CI with no network: no image optimisation service, no telemetry.
  images: { unoptimized: true },
  // Otherwise next dev writes an AGENTS.md into the fixture on every start.
  agentRules: false,
};

export default config;
