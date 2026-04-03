import { logger } from "./logger";

const BAGS_BASE_URL = "https://public-api-v2.bags.fm/api/v1";

export type BagsApiResult<T> = {
  ok: true;
  data: T;
} | {
  ok: false;
  status: number;
  error: string;
};

function getApiKey(): string {
  const key = process.env.BAGS_API_KEY;
  if (!key) {
    throw new Error("BAGS_API_KEY environment variable is not set");
  }
  return key;
}

async function bagsApiFetch<T>(path: string, options?: RequestInit): Promise<BagsApiResult<T>> {
  try {
    if (!process.env.BAGS_API_KEY) {
      return { ok: false, status: 503, error: "BAGS_API_KEY not configured" };
    }

    const url = `${BAGS_BASE_URL}${path}`;
    const response = await fetch(url, {
      ...options,
      headers: {
        "x-api-key": getApiKey(),
        "Content-Type": "application/json",
        ...options?.headers,
      },
    });

    if (response.status === 429) {
      logger.warn({ path }, "Bags API rate limited");
      return { ok: false, status: 429, error: "Rate limit exceeded (1000 req/hour)" };
    }

    if (response.status === 404) {
      return { ok: false, status: 404, error: "Resource not found" };
    }

    if (!response.ok) {
      logger.warn({ status: response.status, path }, "Bags API returned non-OK status");
      return { ok: false, status: response.status, error: `Upstream error (${response.status})` };
    }

    const data = await response.json();
    if (data.success === false) {
      const errorMsg = typeof data.response === "string" ? data.response : JSON.stringify(data.response || data.error);
      logger.warn({ path, error: errorMsg }, "Bags API returned error");
      return { ok: false, status: 422, error: errorMsg };
    }

    return { ok: true, data: (data.response ?? data) as T };
  } catch (err) {
    logger.warn({ err, path }, "Bags API request failed");
    return { ok: false, status: 502, error: "Failed to connect to Bags API" };
  }
}

export interface BagsLifetimeFees {
  totalFees?: number;
  [key: string]: unknown;
}

export interface BagsCreator {
  publicKey?: string;
  [key: string]: unknown;
}

export async function getTokenLifetimeFees(tokenMint: string): Promise<BagsApiResult<BagsLifetimeFees>> {
  return bagsApiFetch<BagsLifetimeFees>(
    `/token-launch/lifetime-fees?tokenMint=${encodeURIComponent(tokenMint)}`
  );
}

export async function getTokenCreators(tokenMint: string): Promise<BagsApiResult<BagsCreator[]>> {
  return bagsApiFetch<BagsCreator[]>(
    `/token-launch/creators?tokenMint=${encodeURIComponent(tokenMint)}`
  );
}

let cachedPingResult: { reachable: boolean; checkedAt: number } | null = null;
const PING_CACHE_MS = 60_000;

export async function pingBagsApi(): Promise<boolean> {
  if (cachedPingResult && Date.now() - cachedPingResult.checkedAt < PING_CACHE_MS) {
    return cachedPingResult.reachable;
  }
  try {
    const result = await bagsApiFetch<{ message: string }>("/ping");
    const reachable = result.ok && result.data?.message === "pong";
    cachedPingResult = { reachable, checkedAt: Date.now() };
    return reachable;
  } catch {
    cachedPingResult = { reachable: false, checkedAt: Date.now() };
    return false;
  }
}

export function isBagsApiConfigured(): boolean {
  return !!process.env.BAGS_API_KEY;
}
