import { fetchWithTimeout, readJson } from "./http";

export const CATEGORIES = [
  "destination",
  "hotel",
  "restaurant",
  "attraction",
  "food",
  "experience",
  "other",
] as const;
export type Category = (typeof CATEGORIES)[number];

export type ExtractedPlace = {
  name: string;
  category: Category;
  city?: string;
  country?: string;
  evidence?: string;
  confidence?: number;
};

export type ExtractionResult =
  | { status: "completed"; provider: string; places: ExtractedPlace[]; message?: string }
  | { status: "not_configured" | "unavailable"; provider: string; message: string };

export type ExtractionInput = {
  platform: string;
  title?: string;
  description?: string;
  authorName?: string;
  note?: string;
};

const SYSTEM_PROMPT = `You extract travel places from social media post metadata.
Rules:
- Only return places that are explicitly named in the provided text. Never guess or infer places that are not named.
- Do not invent addresses, coordinates, prices or ratings.
- "evidence" must be a short verbatim quote from the text that names the place.
- category is one of: destination (city/region/country), hotel, restaurant, attraction, food (a dish or food item tied to a place), experience (tour/activity), other.
- city and country only if stated or unambiguous from the text; otherwise null.
- confidence is 0..1 for how certain you are the place is real and correctly categorised.
- Return {"places": []} if no places are named.`;

const JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["places"],
  properties: {
    places: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["name", "category", "city", "country", "evidence", "confidence"],
        properties: {
          name: { type: "string" },
          category: { type: "string", enum: [...CATEGORIES] },
          city: { type: ["string", "null"] },
          country: { type: ["string", "null"] },
          evidence: { type: "string" },
          confidence: { type: "number" },
        },
      },
    },
  },
} as const;

function buildUserText(input: ExtractionInput): string {
  return [
    `Platform: ${input.platform}`,
    input.authorName && `Creator: ${input.authorName}`,
    input.title && `Title: ${input.title}`,
    input.description && `Description/caption: ${input.description.slice(0, 6000)}`,
    input.note && `User note: ${input.note.slice(0, 2000)}`,
  ]
    .filter(Boolean)
    .join("\n");
}

type RawPlace = {
  name?: unknown;
  category?: unknown;
  city?: unknown;
  country?: unknown;
  evidence?: unknown;
  confidence?: unknown;
};

export const placeKey = (p: { name: string; city?: string; country?: string }) =>
  [p.name, p.city ?? "", p.country ?? ""].map((v) => v.trim().toLowerCase()).join("|");

function sanitize(raw: unknown, sourceText: string): ExtractedPlace[] {
  const list = (raw as { places?: RawPlace[] })?.places;
  if (!Array.isArray(list)) return [];
  const haystack = sourceText.toLowerCase();
  const seen = new Set<string>();
  const out: ExtractedPlace[] = [];
  for (const p of list) {
    if (typeof p.name !== "string" || !p.name.trim()) continue;
    const name = p.name.trim();
    // Drop anything whose name does not appear in the source text.
    if (!haystack.includes(name.toLowerCase())) continue;
    const city = typeof p.city === "string" && p.city ? p.city : undefined;
    const country = typeof p.country === "string" && p.country ? p.country : undefined;
    const key = placeKey({ name, city, country });
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      name,
      category: CATEGORIES.includes(p.category as Category) ? (p.category as Category) : "other",
      city,
      country,
      evidence: typeof p.evidence === "string" ? p.evidence.slice(0, 300) : undefined,
      confidence:
        typeof p.confidence === "number" ? Math.max(0, Math.min(1, p.confidence)) : undefined,
    });
  }
  return out;
}

async function extractWithOpenAI(text: string, apiKey: string): Promise<ExtractionResult> {
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const res = await fetchWithTimeout(
    "https://api.openai.com/v1/chat/completions",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        temperature: 0,
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: text },
        ],
        response_format: {
          type: "json_schema",
          json_schema: { name: "places", strict: true, schema: JSON_SCHEMA },
        },
      }),
    },
    45_000,
  );
  const provider = `openai:${model}`;
  if (!res.ok) {
    return { status: "unavailable", provider, message: `OpenAI returned ${res.status}.` };
  }
  const data = (await readJson(res)) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content ?? "{}";
  return { status: "completed", provider, places: sanitize(JSON.parse(content), text) };
}

async function extractWithAnthropic(text: string, apiKey: string): Promise<ExtractionResult> {
  const model = process.env.ANTHROPIC_MODEL || "claude-3-5-haiku-latest";
  const res = await fetchWithTimeout(
    "https://api.anthropic.com/v1/messages",
    {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        max_tokens: 2000,
        temperature: 0,
        system: SYSTEM_PROMPT,
        tools: [{ name: "record_places", description: "Record extracted places", input_schema: JSON_SCHEMA }],
        tool_choice: { type: "tool", name: "record_places" },
        messages: [{ role: "user", content: text }],
      }),
    },
    45_000,
  );
  const provider = `anthropic:${model}`;
  if (!res.ok) {
    return { status: "unavailable", provider, message: `Anthropic returned ${res.status}.` };
  }
  const data = (await readJson(res)) as { content?: { type: string; input?: unknown }[] };
  const tool = data.content?.find((c) => c.type === "tool_use");
  return { status: "completed", provider, places: sanitize(tool?.input ?? {}, text) };
}

export async function extractPlaces(input: ExtractionInput): Promise<ExtractionResult> {
  const text = buildUserText(input);
  if (!input.title && !input.description && !input.note) {
    return {
      status: "unavailable",
      provider: "none",
      message: "No caption, title or note was available to analyse.",
    };
  }
  if (process.env.OPENAI_API_KEY) return extractWithOpenAI(text, process.env.OPENAI_API_KEY);
  if (process.env.ANTHROPIC_API_KEY) return extractWithAnthropic(text, process.env.ANTHROPIC_API_KEY);
  return {
    status: "not_configured",
    provider: "none",
    message: "AI extraction needs OPENAI_API_KEY or ANTHROPIC_API_KEY. You can add places manually.",
  };
}
