import { fetchWithTimeout, readJson } from "./http";

export type VerifiedPlace = {
  provider: string;
  providerPlaceId: string;
  name: string;
  address?: string;
  lat?: number;
  lng?: number;
  providerUrl?: string;
  city?: string;
  country?: string;
};

export type VerificationResult =
  | { status: "found"; place: VerifiedPlace }
  | { status: "not_found" }
  | { status: "not_configured"; message: string };

function simplify(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}

function namesMatch(query: string, candidate?: string): boolean {
  if (!candidate) return false;
  const a = simplify(query);
  const b = simplify(candidate);
  return a.length > 0 && b.length > 0 && (a.includes(b) || b.includes(a));
}

export function verificationProviderId(): string | null {
  return process.env.GOOGLE_PLACES_API_KEY ? "google_places" : null;
}

export async function verifyPlace(query: {
  name: string;
  city?: string;
  country?: string;
}): Promise<VerificationResult> {
  const key = process.env.GOOGLE_PLACES_API_KEY;
  if (!key) {
    return {
      status: "not_configured",
      message: "Place verification needs GOOGLE_PLACES_API_KEY.",
    };
  }
  const res = await fetchWithTimeout("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": key,
      "X-Goog-FieldMask": "places.id,places.displayName,places.formattedAddress,places.location,places.googleMapsUri,places.addressComponents",
    },
    body: JSON.stringify({
      textQuery: [query.name, query.city, query.country].filter(Boolean).join(", "),
      pageSize: 1,
    }),
  });
  if (!res.ok) return { status: "not_found" };
  const data = (await readJson(res)) as {
    places?: {
      id: string;
      displayName?: { text?: string };
      formattedAddress?: string;
      location?: { latitude: number; longitude: number };
      googleMapsUri?: string;
      addressComponents?: { longText?: string; types?: string[] }[];
    }[];
  };
  const p = data.places?.[0];
  // Text Search always returns its best guess; only accept it when the names match.
  if (!p || !namesMatch(query.name, p.displayName?.text)) return { status: "not_found" };
  const component = (...types: string[]) =>
    types
      .map((t) => p.addressComponents?.find((c) => c.types?.includes(t))?.longText)
      .find(Boolean);
  return {
    status: "found",
    place: {
      provider: "google_places",
      providerPlaceId: p.id,
      name: p.displayName?.text ?? query.name,
      address: p.formattedAddress,
      lat: p.location?.latitude,
      lng: p.location?.longitude,
      providerUrl: p.googleMapsUri,
      city: component("locality", "postal_town", "administrative_area_level_2"),
      country: component("country"),
    },
  };
}
