import QRCode from "qrcode";
import { publicRequestOrigin } from "@/lib/request-origin";

// Generate the web download QR for the host the visitor is actually using,
// including local/LAN previews and production behind the reverse proxy.
export async function GET(request: Request) {
  const origin = publicRequestOrigin(request.headers, new URL(request.url).origin);
  const svg = await QRCode.toString(new URL("/register", origin).href, {
    type: "svg",
    margin: 4,
    color: { dark: "#041c15", light: "#ffffff" },
  });

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "private, no-store",
    },
  });
}
