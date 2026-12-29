import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Portal pages read cookies, headers, and form input at request time.
  cacheComponents: false,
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
