/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as integrations from "../integrations.js";
import type * as lib_reviews from "../lib/reviews.js";
import type * as lib_urls from "../lib/urls.js";
import type * as places from "../places.js";
import type * as processing from "../processing.js";
import type * as providers_extraction from "../providers/extraction.js";
import type * as providers_http from "../providers/http.js";
import type * as providers_metadata from "../providers/metadata.js";
import type * as providers_verification from "../providers/verification.js";
import type * as saves from "../saves.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  integrations: typeof integrations;
  "lib/reviews": typeof lib_reviews;
  "lib/urls": typeof lib_urls;
  places: typeof places;
  processing: typeof processing;
  "providers/extraction": typeof providers_extraction;
  "providers/http": typeof providers_http;
  "providers/metadata": typeof providers_metadata;
  "providers/verification": typeof providers_verification;
  saves: typeof saves;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
