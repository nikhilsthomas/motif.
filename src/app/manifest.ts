import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "MOTIF",
    short_name: "MOTIF",
    description: "Save it. MOTIF makes it happen.",
    start_url: "/",
    display: "standalone",
    background_color: "#f6f2ec",
    theme_color: "#f6f2ec",
    icons: [{ src: "/favicon.ico", sizes: "any", type: "image/x-icon" }],
    share_target: {
      action: "/save",
      method: "GET",
      params: { title: "title", text: "text", url: "url" },
    },
  } as MetadataRoute.Manifest;
}
