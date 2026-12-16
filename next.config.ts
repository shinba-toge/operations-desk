import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false,
  poweredByHeader: false,
  reactStrictMode: true,
  ...(process.env.STATIC_EXPORT === "1" && { output: "export" }),
};

export default config;
