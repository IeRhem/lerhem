import type { NextConfig } from "next";

const r2PublicDomain = (process.env.R2_PUBLIC_CUSTOM_DOMAIN ?? "")
  .trim()
  .replace(/^https?:\/\//i, "")
  .replace(/\/+$/, "");

function parseApiImagePatterns() {
  const raw = (
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.API_INTERNAL_URL ||
    ""
  ).trim();
  if (!raw) return [];
  try {
    const parsed = new URL(raw);
    const protocol = parsed.protocol.replace(":", "");
    if (protocol !== "http" && protocol !== "https") return [];
    const base = {
      protocol: protocol as "http" | "https",
      hostname: parsed.hostname,
      ...(parsed.port ? { port: parsed.port } : {}),
    };
    return [
      { ...base, pathname: "/media/**" },
      { ...base, pathname: "/api/v1/content/media/**" },
    ];
  } catch {
    return [];
  }
}

const allowedDevOrigins =
  process.env.NODE_ENV === "development"
    ? (process.env.NEXT_ALLOWED_DEV_ORIGINS ?? "")
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    : [];

const nextConfig: NextConfig = {
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
  transpilePackages: ["@lerhem/ui", "@lerhem/api-client"],
  experimental: {
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  images: {
    dangerouslyAllowLocalIP: process.env.NODE_ENV === "development",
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
      {
        protocol: "http",
        hostname: "localhost",
        port: "8000",
        pathname: "/api/v1/content/media/**",
      },
      {
        protocol: "http",
        hostname: "127.0.0.1",
        port: "8000",
        pathname: "/api/v1/content/media/**",
      },
      {
        protocol: "https",
        hostname: "**.r2.dev",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "**.up.railway.app",
        pathname: "/api/v1/content/media/**",
      },
      ...parseApiImagePatterns(),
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
