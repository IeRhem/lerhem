import { ImageResponse } from "next/og";

export const OG_SIZE = {
  width: 1200,
  height: 630,
};

export const OG_CONTENT_TYPE = "image/png";

export interface OgCardProps {
  eyebrow: string;
  title: string;
  description: string;
  tags?: string[];
  footerRight?: string;
}

function truncateText(value: string, maxLength: number): string {
  const cleaned = value.trim().replace(/\s+/g, " ");
  if (cleaned.length <= maxLength) return cleaned;
  return `${cleaned.slice(0, maxLength - 1).trimEnd()}…`;
}

export function renderOgCard({
  eyebrow,
  title,
  description,
  tags = [],
  footerRight = "lerhem.dev",
}: OgCardProps): ImageResponse {
  const displayTitle = truncateText(title, 96);
  const displayDesc = truncateText(description, 165);
  const displayTags = tags.slice(0, 4);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#09090b",
          backgroundImage:
            "radial-gradient(circle at 88% 12%, rgba(37, 99, 235, 0.35), transparent 46%), radial-gradient(circle at 12% 88%, rgba(163, 230, 53, 0.22), transparent 48%)",
          padding: "56px 64px",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Row: Brand Lockup & Eyebrow */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <svg
              width="44"
              height="44"
              viewBox="0 0 64 64"
              fill="none"
            >
              <rect width="64" height="64" rx="16" fill="#18181b" stroke="#27272a" strokeWidth="2" />
              <path
                d="M19 18v28h14"
                stroke="#fafafa"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M36 46V28c0-5 4-9 9-9h4"
                stroke="#60a5fa"
                strokeWidth="6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="47" cy="43" r="5" fill="#a3e635" />
            </svg>
            <span
              style={{
                fontSize: 30,
                fontWeight: 700,
                letterSpacing: "-0.02em",
                color: "#fafafa",
              }}
            >
              leRhem
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "8px 18px",
              borderRadius: "999px",
              backgroundColor: "rgba(163, 230, 53, 0.14)",
              border: "1px solid rgba(163, 230, 53, 0.4)",
              color: "#d9f99d",
              fontSize: 18,
              fontWeight: 600,
            }}
          >
            {eyebrow}
          </div>
        </div>

        {/* Center Content */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "20px",
            maxWidth: "980px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 56,
              fontWeight: 800,
              lineHeight: 1.1,
              letterSpacing: "-0.03em",
              color: "#fafafa",
            }}
          >
            {displayTitle}
          </div>
          {displayDesc && (
            <div
              style={{
                display: "flex",
                fontSize: 26,
                lineHeight: 1.4,
                color: "#a1a1aa",
              }}
            >
              {displayDesc}
            </div>
          )}
        </div>

        {/* Footer Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            borderTop: "1px solid #27272a",
            paddingTop: "24px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {displayTags.length > 0 ? (
              displayTags.map((tag) => (
                <span
                  key={tag}
                  style={{
                    padding: "6px 14px",
                    borderRadius: "8px",
                    backgroundColor: "#18181b",
                    border: "1px solid #27272a",
                    color: "#e4e4e7",
                    fontSize: 17,
                    fontWeight: 500,
                  }}
                >
                  {tag}
                </span>
              ))
            ) : (
              <span
                style={{
                  fontSize: 19,
                  color: "#a1a1aa",
                }}
              >
                Rhema Joseph · Full-Stack Systems Architecture
              </span>
            )}
          </div>

          <span
            style={{
              fontSize: 20,
              fontWeight: 600,
              color: "#60a5fa",
            }}
          >
            {footerRight}
          </span>
        </div>
      </div>
    ),
    { ...OG_SIZE },
  );
}
