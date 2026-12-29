import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  // Four images of 5 MB each, plus the form's text.
  experimental: { serverActions: { bodySizeLimit: "21mb" } },
  images: {
    // None on purpose: the optimizer keeps its copy even after a moderator hides
    // an idea, so members' images are served by /images only.
    localPatterns: [],
    // Object form on purpose: a URL here would reject the avatars' `?v=4`.
    remotePatterns: [
      { protocol: "https", hostname: "avatars.githubusercontent.com" },
    ],
  },
  headers: async () => [
    {
      // Demos bring their own, stricter policy.
      source: "/((?!demos/).*)",
      headers: [
        // Keeps a demo from sending its frame to another site.
        {
          key: "Content-Security-Policy",
          value: "frame-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
        },
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    },
  ],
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
