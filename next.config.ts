import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  /* Pin the Turbopack workspace root to this project directory. Without this,
     Turbopack can mis-infer the root when a parent folder also contains a
     lockfile, and compile files from sibling projects. */
  turbopack: {
    root: process.cwd(),
  },
  outputFileTracingRoot: process.cwd(),
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
};

export default nextConfig;
