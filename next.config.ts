import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@nhost/nextjs", "@nhost/react", "@nhost/nhost-js"],
  // Next.js 16 uses Turbopack by default
  turbopack: {},
  experimental: {
    serverActions: {
      allowedOrigins: ["*"],
    },
  },
};

export default nextConfig;
