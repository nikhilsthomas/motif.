# MOTIF

AI-powered travel and food discovery. **Save it. MOTIF makes it happen.**

Turn saved travel, food, hotel and destination videos from Instagram, TikTok, YouTube and the web into structured, searchable inspiration and personalised itineraries.

## Stack

- **Frontend:** Next.js 15 (App Router), TypeScript, Tailwind CSS v4, shadcn/ui
- **Backend & database:** Convex (`convex/`)
- **Provider adapters:** `convex/providers/`, covering link metadata (YouTube/TikTok oEmbed, Instagram via Meta oEmbed, Open Graph for the web), AI extraction (OpenAI or Anthropic) and place verification (Google Places)

## Running locally

```bash
npm install
npx convex dev        # starts/links a Convex deployment and writes .env.local
npm run dev           # http://localhost:3000
```

For a local backend without a Convex account, run `CONVEX_AGENT_MODE=anonymous npx convex dev`.

## Provider credentials

All credentials are server-side and live on the Convex deployment (`npx convex env set NAME value`). See `.env.example`. Without them, MOTIF still saves links and public metadata, and shows each missing provider as "Not configured" on the Profile page and on each save. MOTIF never invents places, addresses, coordinates or prices.

## Processing pipeline

1. `saves.create` extracts the URL, normalises it for duplicate detection (keeping the original URL), detects the platform and schedules processing.
2. `processing.processSave` (async action) fetches metadata, runs AI extraction and verifies places. Transient failures are retried with backoff (up to 3 attempts).
3. Extracted places are stored as `placeMentions` with evidence and confidence. The user confirms or rejects each one. Confirmed places become canonical `places`.
