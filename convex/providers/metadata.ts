import { normalizeUrl, type Platform } from "../lib/urls";
import { fetchWithTimeout, readJson, readTextCapped } from "./http";

export type MetadataResult = {
  status: "completed" | "unavailable" | "not_configured";
  provider: string;
  message?: string;
  title?: string;
  description?: string;
  authorName?: string;
  authorUrl?: string;
  thumbnailUrl?: string;
  siteName?: string;
  /** Some fields could not be fetched this time; keep earlier values for them. */
  partial?: boolean;
};

interface MetadataProvider {
  id: string;
  supports(platform: Platform): boolean;
  fetch(url: string): Promise<MetadataResult>;
}

type OEmbed = {
  title?: string;
  author_name?: string;
  author_url?: string;
  thumbnail_url?: string;
  provider_name?: string;
};

async function fetchOEmbed(endpoint: string, provider: string): Promise<MetadataResult> {
  const res = await fetchWithTimeout(endpoint, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    return {
      status: "unavailable",
      provider,
      message: `The platform returned ${res.status}. The post may be private, removed or region-restricted.`,
    };
  }
  const data = (await readJson(res)) as OEmbed;
  return {
    status: "completed",
    provider,
    title: data.title || undefined,
    authorName: data.author_name || undefined,
    authorUrl: data.author_url || undefined,
    thumbnailUrl: data.thumbnail_url || undefined,
    siteName: data.provider_name || undefined,
  };
}

const youtube: MetadataProvider = {
  id: "youtube_oembed",
  supports: (p) => p === "youtube",
  async fetch(url) {
    const result = await fetchOEmbed(
      `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`,
      "youtube_oembed",
    );
    const key = process.env.YOUTUBE_API_KEY;
    const id = new URL(normalizeUrl(url).normalized).searchParams.get("v");
    if (!key || !id) return result;
    // The Data API also covers public videos whose oEmbed is disabled (embedding off).
    let data: {
      items?: {
        snippet?: {
          title?: string;
          description?: string;
          channelTitle?: string;
          thumbnails?: Record<string, { url?: string }>;
        };
      }[];
    };
    try {
      const res = await fetchWithTimeout(
        `https://www.googleapis.com/youtube/v3/videos?part=snippet&id=${id}&key=${key}`,
      );
      if (!res.ok) return result;
      data = (await readJson(res)) as typeof data;
    } catch (err) {
      // Keep usable oEmbed metadata when only the description lookup is failing.
      if (result.status === "completed") return { ...result, partial: true };
      throw err;
    }
    const snippet = data.items?.[0]?.snippet;
    if (!snippet) return result;
    if (result.status === "completed") {
      return snippet.description
        ? { ...result, description: snippet.description, provider: "youtube_oembed+youtube_data_api" }
        : result;
    }
    return {
      status: "completed",
      provider: "youtube_data_api",
      title: snippet.title || undefined,
      description: snippet.description || undefined,
      authorName: snippet.channelTitle || undefined,
      thumbnailUrl: snippet.thumbnails?.high?.url ?? snippet.thumbnails?.default?.url,
      siteName: "YouTube",
    };
  },
};

const tiktok: MetadataProvider = {
  id: "tiktok_oembed",
  supports: (p) => p === "tiktok",
  async fetch(url) {
    const result = await fetchOEmbed(
      `https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`,
      "tiktok_oembed",
    );
    // TikTok's oEmbed "title" is the post caption.
    return result.title ? { ...result, description: result.title } : result;
  },
};

const instagram: MetadataProvider = {
  id: "instagram_oembed",
  supports: (p) => p === "instagram",
  async fetch(url) {
    const token = process.env.META_OEMBED_ACCESS_TOKEN;
    if (!token) {
      return {
        status: "not_configured",
        provider: "instagram_oembed",
        message:
          "Instagram metadata requires a Meta oEmbed access token (META_OEMBED_ACCESS_TOKEN). Add places manually or paste the caption as a note.",
      };
    }
    return fetchOEmbed(
      `https://graph.facebook.com/v21.0/instagram_oembed?url=${encodeURIComponent(url)}&access_token=${token}`,
      "instagram_oembed",
    );
  },
};

function isPrivateHost(host: string): boolean {
  const h = host.toLowerCase().replace(/^\[|\]$/g, "");
  return (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".internal") ||
    h === "::1" ||
    /^(127|10|0)\./.test(h) ||
    /^192\.168\./.test(h) ||
    /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    /^f[cd][0-9a-f]{2}:/.test(h)
  );
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
}

function metaContent(html: string, key: string): string | undefined {
  // Parse each <meta> tag on its own so attributes never span tags.
  for (const tag of html.match(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi) ?? []) {
    const attrs: Record<string, string> = {};
    for (const m of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
      attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4];
    }
    const names = [attrs.property, attrs.name].map((n) => n?.toLowerCase());
    if (names.includes(key) && attrs.content) return decodeEntities(attrs.content.trim());
  }
  return undefined;
}

const MAX_REDIRECTS = 5;

function absoluteUrl(href: string, base: URL): string | undefined {
  try {
    return new URL(href, base).toString();
  } catch {
    return undefined;
  }
}

const openGraph: MetadataProvider = {
  id: "open_graph",
  supports: (p) => p === "web",
  async fetch(url) {
    // Follow redirects manually so every hop is checked against private hosts.
    let current = new URL(url);
    let res: Response | undefined;
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!["http:", "https:"].includes(current.protocol) || isPrivateHost(current.hostname)) {
        return { status: "unavailable", provider: "open_graph", message: "Private network addresses are not fetched." };
      }
      res = await fetchWithTimeout(current.toString(), {
        headers: { "User-Agent": "MOTIFBot/0.1 (+metadata preview)", Accept: "text/html" },
        redirect: "manual",
      });
      const location = res.headers.get("location");
      if (res.status < 300 || res.status >= 400 || !location) break;
      current = new URL(location, current);
      res = undefined;
    }
    if (!res) {
      return { status: "unavailable", provider: "open_graph", message: "The page redirected too many times." };
    }
    if (!res.ok) {
      return { status: "unavailable", provider: "open_graph", message: `The page returned ${res.status}.` };
    }
    if (!(res.headers.get("content-type") ?? "").includes("html")) {
      return { status: "unavailable", provider: "open_graph", message: "The link is not a web page." };
    }
    const html = await readTextCapped(res, 500_000);
    const titleTag = html.match(/<title[^>]*>([^<]*)<\/title>/i)?.[1];
    const image = metaContent(html, "og:image");
    return {
      status: "completed",
      provider: "open_graph",
      title: metaContent(html, "og:title") ?? (titleTag ? decodeEntities(titleTag.trim()) : undefined),
      description: metaContent(html, "og:description") ?? metaContent(html, "description"),
      thumbnailUrl: image ? absoluteUrl(image, current) : undefined,
      siteName: metaContent(html, "og:site_name"),
    };
  },
};

const providers: MetadataProvider[] = [youtube, tiktok, instagram, openGraph];

export async function fetchMetadata(url: string, platform: Platform): Promise<MetadataResult> {
  const provider = providers.find((p) => p.supports(platform));
  if (!provider) return { status: "unavailable", provider: "none", message: "Unsupported link." };
  return provider.fetch(url);
}
