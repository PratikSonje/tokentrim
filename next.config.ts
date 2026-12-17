import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    // Use worker threads so builds run cleanly in restricted local sandboxes without loopback TCP.
    turbopackPluginRuntimeStrategy: "workerThreads",
  },
};

export default nextConfig;
