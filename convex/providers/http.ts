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
