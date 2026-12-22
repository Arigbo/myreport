import type { MetadataRoute } from "next";

// Generated once at build time (the site is a static export).
export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MyReport · Field service tracker",
    short_name: "MyReport",
    description: "Log your field service each day and send your monthly report in one tap.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f5fb",
    theme_color: "#7c3aed",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }],
  };
}
