export const PLATFORMS = ["youtube", "tiktok", "instagram", "web"] as const;
export type Platform = (typeof PLATFORMS)[number];

// Safe to drop on any site.
const UNIVERSAL_TRACKING_PARAMS = [/^utm_/i, /^fbclid$/i, /^gclid$/i];
// Only known to be tracking on the supported social platforms.
const SOCIAL_TRACKING_PARAMS = [
  ...UNIVERSAL_TRACKING_PARAMS,
  /^igsh(id)?$/i,
  /^si$/i,
  /^feature$/i,
  /^_r$/i,
  /^_t$/i,
  /^is_from_webapp$/i,
  /^sender_device$/i,
  /^share_/i,
  /^ref$/i,
];

/** Extracts the first http(s) URL from free text (e.g. a share-sheet payload). */
export function extractUrl(input: string): string | null {
  const match = input.match(/https?:\/\/[^\s<>"']+/i);
  if (match) {
    let url = match[0];
    // Strip trailing punctuation and unbalanced closing parentheses (e.g. "(see https://x.com/a)").
    for (;;) {
      const stripped = url.replace(/[.,;:!?]+$/, "");
      const unbalanced =
        stripped.endsWith(")") && (stripped.match(/\(/g)?.length ?? 0) < (stripped.match(/\)/g)?.length ?? 0);
      const next = unbalanced ? stripped.slice(0, -1) : stripped;
      if (next === url) return url;
      url = next;
    }
  }
  const trimmed = input.trim();
  if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(trimmed)) return `https://${trimmed}`;
  return null;
}

export function detectPlatform(url: URL): Platform {
  const host = url.hostname.replace(/^(www\.|m\.|mobile\.)/, "").toLowerCase();
  if (host === "youtu.be" || host.endsWith("youtube.com")) return "youtube";
  if (host.endsWith("tiktok.com")) return "tiktok";
  if (host === "instagr.am" || host.endsWith("instagram.com")) return "instagram";
  return "web";
}

/**
 * Canonical form used for duplicate detection. The original URL is always
 * stored separately and never replaced.
 */
export function normalizeUrl(raw: string): { url: URL; normalized: string; platform: Platform } {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http(s) links can be saved.");
  }
  const platform = detectPlatform(url);
  const out = new URL(url.toString());
  out.protocol = "https:";
  // Hash-routed pages ("#/path", "#!/path") are distinct pages; other fragments are anchors.
  if (!/^#!?\//.test(out.hash)) out.hash = "";
  // m./mobile. are only known aliases on the social platforms; elsewhere they can be different sites.
  const prefix = platform === "web" ? /^www\./ : /^(www\.|m\.|mobile\.)/;
  out.hostname = out.hostname.toLowerCase().replace(prefix, "");

  if (platform === "youtube") {
    let id: string | null = null;
    if (out.hostname === "youtu.be") id = out.pathname.slice(1).split("/")[0];
    else if (out.pathname === "/watch") id = out.searchParams.get("v");
    else {
      const m = out.pathname.match(/^\/(shorts|embed|live)\/([\w-]+)/);
      if (m) id = m[2];
    }
    if (id) return { url, platform, normalized: `https://youtube.com/watch?v=${id}` };
  }

  for (const key of [...out.searchParams.keys()]) {
    const tracking = platform === "web" ? UNIVERSAL_TRACKING_PARAMS : SOCIAL_TRACKING_PARAMS;
    if (tracking.some((re) => re.test(key))) out.searchParams.delete(key);
  }
  if (platform === "instagram" || platform === "tiktok") out.search = "";
  out.searchParams.sort();
  if (out.pathname.length > 1 && out.pathname.endsWith("/")) out.pathname = out.pathname.slice(0, -1);
  return { url, platform, normalized: out.toString() };
}
