import { ImageResponse } from "next/og";

export const alt = "FinNova Relief";
export const size = { width: 1200, height: 630 };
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
          padding: 72,
          background: "linear-gradient(145deg, #f7f4ee 0%, #e7f3ee 55%, #d5e7f2 100%)",
          color: "#102033",
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: -0.5 }}>FinNova Relief</div>
        <div style={{ fontSize: 68, lineHeight: 1.05, letterSpacing: -2, maxWidth: 900 }}>
          22% program fee. Weekly payments into an account you own.
        </div>
        <div style={{ fontSize: 28, color: "#3d5166" }}>Florida business debt settlement</div>
      </div>
    ),
    size,
  );
}
