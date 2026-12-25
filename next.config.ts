import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page is private and personal, so pages render fresh for each request.
  cacheComponents: false,
  // Reminders can stop a command halfway when nobody is there to answer.
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "6mb" } },
  // The developer badge would cover the bottom bar in screenshots.
  devIndicators: false,
  allowedDevOrigins: ["127.0.0.1"],
  turbopack: {
    // Worktrees sit inside this folder, so say where the project starts.
    root: import.meta.dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
