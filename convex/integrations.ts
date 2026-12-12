import { query } from "./_generated/server";

const INTEGRATIONS = [
  { id: "youtube", label: "YouTube metadata", purpose: "Public oEmbed (no key needed)", env: null },
  { id: "youtube_data", label: "YouTube descriptions", purpose: "Video descriptions for better extraction", env: ["YOUTUBE_API_KEY"] },
  { id: "tiktok", label: "TikTok metadata", purpose: "Public oEmbed (no key needed)", env: null },
  { id: "instagram", label: "Instagram metadata", purpose: "Official Meta oEmbed", env: ["META_OEMBED_ACCESS_TOKEN"] },
  { id: "web", label: "Web pages", purpose: "Open Graph tags (no key needed)", env: null },
  { id: "ai", label: "AI extraction", purpose: "Finds places named in captions", env: ["OPENAI_API_KEY", "ANTHROPIC_API_KEY"] },
  { id: "places", label: "Place verification", purpose: "Addresses and coordinates", env: ["GOOGLE_PLACES_API_KEY"] },
] as const;

/** Reports which providers are configured. Never returns secret values. */
export const status = query({
  args: {},
  handler: async () =>
    INTEGRATIONS.map((i) => ({
      id: i.id,
      label: i.label,
      purpose: i.purpose,
      envVars: i.env ? [...i.env] : [],
      configured: i.env === null || i.env.some((name) => Boolean(process.env[name])),
    })),
});
