import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

const logoSrc = `data:image/png;base64,${await readFile(
  join(process.cwd(), "public", "logo-og.png"),
  "base64",
)}`;

export const alt = "Threadboard — Plain Markdown, Blocks & Infinite Canvas";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage(): ImageResponse {
  return new ImageResponse(
    <div
      style={{
        display: "flex",
        width: "100%",
        height: "100%",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#f4f3f7",
        padding: 72,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} alt="" width={96} height={96} style={{ width: 96, height: 96 }} />
        <div style={{ display: "flex", fontSize: 30, color: "#6851d6" }}>.md + canvas</div>
        <div
          style={{
            display: "flex",
            fontSize: 76,
            lineHeight: 1.05,
            letterSpacing: -3,
            color: "#282631",
            fontWeight: 700,
          }}
        >
          One calm workspace for
          <br />
          notes, blocks & sketches
        </div>
      </div>
      <div
        style={{
          display: "flex",
          fontSize: 28,
          color: "#5d5a66",
        }}
      >
        Threadboard — portable Markdown with a visual mind
      </div>
    </div>,
    size,
  );
}
