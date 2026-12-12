/** Errors worth retrying (network failures, timeouts, 429/5xx). */
export class TransientProviderError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TransientProviderError";
  }
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit = {},
  timeoutMs = 10_000,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    if (res.status === 429 || res.status >= 500) {
      throw new TransientProviderError(`${new URL(url).hostname} responded ${res.status}`);
    }
    return res;
  } catch (err) {
    if (err instanceof TransientProviderError) throw err;
    throw new TransientProviderError(
      `Could not reach ${new URL(url).hostname}: ${err instanceof Error ? err.message : String(err)}`,
    );
  } finally {
    clearTimeout(timer);
  }
}

/** Reads at most `maxBytes` of a response body, giving up after `timeoutMs`. */
export async function readTextCapped(res: Response, maxBytes: number, timeoutMs = 10_000): Promise<string> {
  if (!res.body) return "";
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    void reader.cancel().catch(() => {});
  }, timeoutMs);
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
  } finally {
    clearTimeout(timer);
    void reader.cancel().catch(() => {});
  }
  if (timedOut && total < maxBytes) {
    throw new TransientProviderError(`${new URL(res.url || "http://unknown").hostname} body timed out`);
  }
  const buf = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    buf.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(buf.subarray(0, maxBytes));
}

/** Parses a JSON body, treating a stalled or cut-off body as transient. */
export async function readJson(res: Response, timeoutMs = 10_000): Promise<unknown> {
  const text = await readTextCapped(res, 5_000_000, timeoutMs);
  try {
    return JSON.parse(text);
  } catch {
    throw new TransientProviderError(`${new URL(res.url || "http://unknown").hostname} sent an incomplete response`);
  }
}
