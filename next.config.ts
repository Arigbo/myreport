import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // A fully static site: Firebase Hosting serves it on the free plan, with no server or Cloud Functions.
  output: "export",
};

export default nextConfig;
