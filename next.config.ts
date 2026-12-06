import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" },
    },
  },
  // En local, /api/voix est servi par scripts/dev_api.py ; en production, Vercel exécute api/voix.py.
  async rewrites() {
    return process.env.NODE_ENV === "development" ? [{ source: "/api/voix", destination: "http://127.0.0.1:8001/api/voix" }] : [];
  },
};

export default nextConfig;
