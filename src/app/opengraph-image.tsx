import { ImageResponse } from "next/og";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        height: "100%",
        width: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        padding: "72px",
        backgroundColor: "#0f172a",
        color: "#f8fafc",
      }}
    >
      <div style={{ fontSize: 28, color: "#94a3b8", marginBottom: 16 }}>
        LaunchKit
      </div>
      <div style={{ fontSize: 64, fontWeight: 700, lineHeight: 1.1 }}>
        Production-grade Multi-tenant SaaS Starter
      </div>
      <div style={{ fontSize: 28, color: "#cbd5e1", marginTop: 24 }}>
        Next.js 16.5 · Drizzle ORM · Better Auth · Stripe BillingProvider
      </div>
    </div>,
    size
  );
}
