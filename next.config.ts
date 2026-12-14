import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Nearly every page reads the signed-in user's session, so this app renders
  // dynamically and does not use Cache Components / partial prefetching.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
