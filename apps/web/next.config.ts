import type { NextConfig } from "next";

const r2PublicDomain = process.env.R2_PUBLIC_CUSTOM_DOMAIN;

const nextConfig: NextConfig = {
  allowedDevOrigins: ["10.217.207.182"],
  transpilePackages: ["@lerhem/ui", "@lerhem/api-client"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    remotePatterns: [
      {
        protocol: "http",
        hostname: "localhost",
        port: "8000",
        pathname: "/media/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "8000",
        pathname: "/media/**",
      },
      ...(r2PublicDomain
        ? [
            {
              protocol: "https" as const,
              hostname: r2PublicDomain,
              pathname: "/**",
            },
          ]
        : []),
    ],
  },
  async rewrites() {
    if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) {
      return [];
    }
    const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
    return [
      {
        source: "/ingest/static/:path*",
        destination: "https://us-assets.i.posthog.com/static/:path*",
      },
      {
        source: "/ingest/:path*",
        destination: `${posthogHost}/:path*`,
      },
    ];
  },
  skipTrailingSlashRedirect: true,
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
