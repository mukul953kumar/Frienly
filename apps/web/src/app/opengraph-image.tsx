import { ImageResponse } from "next/og";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background:
            "linear-gradient(135deg, #FBF5FA 0%, #F8E6F5 55%, #F2D8EE 100%)",
          color: "#301B35",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "20px",
              background: "linear-gradient(135deg, #E58CD5, #8E3D89)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#FFFFFF",
              fontSize: "34px",
              fontWeight: 800,
            }}
          >
            F
          </div>
          <div style={{ fontSize: "36px", fontWeight: 800, letterSpacing: "-0.5px" }}>
            Frienly
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "58px",
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: "-1px",
              maxWidth: "960px",
            }}
          >
            Smart Friends & Dating Without Barriers
          </div>
          <div
            style={{
              fontSize: "28px",
              color: "#6C5671",
              lineHeight: 1.4,
              maxWidth: "880px",
            }}
          >
            Live Smart Match, AI selfie verification, and real-time chat — 100% free on frienly.xyz
          </div>
        </div>

        <div style={{ display: "flex", gap: "16px" }}>
          {["Make Friends", "Find a Date", "AI Verified", "100% Free"].map((badge) => (
            <div
              key={badge}
              style={{
                padding: "12px 24px",
                borderRadius: "999px",
                background: "#FFFFFF",
                border: "2px solid #E8D7F0",
                fontSize: "22px",
                fontWeight: 700,
                color: "#8E3D89",
              }}
            >
              {badge}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size }
  );
}
