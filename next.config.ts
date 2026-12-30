import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow phone / LAN testing against this machine's Wi-Fi IP.
  allowedDevOrigins: ["localhost", "127.0.0.1", "192.168.10.13"],
  output: "standalone",
  async rewrites() {
    // Keep the supplied marketing documents independent of the account app's
    // global styles and React lifecycle. All account/API routes stay in Next.
    const pages = ["solutions", "business", "pricing", "use-cases", "coverage", "contact"];
    return {
      beforeFiles: [
        { source: "/", destination: "/marketing/index.html" },
        ...pages.map((page) => ({
          source: `/${page}`,
          destination: `/marketing/${page}/index.html`,
        })),
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
