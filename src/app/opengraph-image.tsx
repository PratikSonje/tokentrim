import { ImageResponse } from "next/og";

export const alt = "TokenTrim by Meterline — Deterministic LLM Cost Optimizer";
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
          backgroundColor: "#020617",
          backgroundImage:
            "radial-gradient(circle at 85% 15%, rgba(16, 185, 129, 0.18), transparent 45%), radial-gradient(circle at 15% 85%, rgba(34, 211, 238, 0.12), transparent 45%)",
          padding: "64px 72px",
          color: "#F8FAFC",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <div
              style={{
                width: "68px",
                height: "68px",
                borderRadius: "16px",
                backgroundColor: "#0F172A",
                border: "2px solid #1E293B",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                padding: "12px",
                gap: "6px",
              }}
            >
              <div
                style={{
                  width: "40px",
                  height: "8px",
                  borderRadius: "4px",
                  backgroundColor: "#34D399",
                  display: "flex",
                }}
              />
              <div
                style={{
                  width: "40px",
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                }}
              >
                <div
                  style={{
                    width: "11px",
                    height: "7px",
                    borderRadius: "3px",
                    backgroundColor: "#22D3EE",
                    marginTop: "2px",
                    display: "flex",
                  }}
                />
                <div
                  style={{
                    width: "8px",
                    height: "24px",
                    borderRadius: "4px",
                    backgroundColor: "#F8FAFC",
                    display: "flex",
                  }}
                />
                <div
                  style={{
                    width: "11px",
                    height: "7px",
                    borderRadius: "3px",
                    backgroundColor: "rgba(16, 185, 129, 0.45)",
                    marginTop: "2px",
                    display: "flex",
                  }}
                />
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "20px",
                  fontWeight: 700,
                  letterSpacing: "0.14em",
                  textTransform: "uppercase",
                  color: "#34D399",
                }}
              >
                TokenTrim
              </span>
              <span style={{ fontSize: "16px", color: "#94A3B8" }}>
                by Meterline
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              borderRadius: "999px",
              border: "1px solid rgba(52, 211, 153, 0.35)",
              backgroundColor: "rgba(16, 185, 129, 0.12)",
              padding: "10px 20px",
              fontSize: "18px",
              fontWeight: 600,
              color: "#6EE7B7",
            }}
          >
            Zero Double-Counting
          </div>
        </div>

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
              fontSize: "64px",
              fontWeight: 700,
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
              color: "#FFFFFF",
              display: "flex",
            }}
          >
            TokenTrim
          </div>
          <div
            style={{
              fontSize: "32px",
              fontWeight: 500,
              lineHeight: 1.35,
              color: "#CBD5E1",
              display: "flex",
            }}
          >
            Deterministic LLM cost optimizer across 5 sequential savings levers.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            borderTop: "1px solid #1E293B",
            paddingTop: "28px",
          }}
        >
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            {[
              "Model Downgrade",
              "Task Routing",
              "Prompt Caching",
              "Batch Pricing",
              "Meterline 20%",
            ].map((lever) => (
              <div
                key={lever}
                style={{
                  display: "flex",
                  borderRadius: "10px",
                  border: "1px solid #1E293B",
                  backgroundColor: "#0F172A",
                  padding: "10px 16px",
                  fontSize: "18px",
                  color: "#E2E8F0",
                }}
              >
                {lever}
              </div>
            ))}
          </div>

          <span style={{ fontSize: "18px", color: "#94A3B8" }}>
            23 Models · 6 Providers
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
