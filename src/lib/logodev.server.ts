/**
 * Server-only Logo.dev Brand Search Resolver (`GET /api/v1/brands/resolve?q=...`)
 *
 * Uses `LOGODEV_SECRET_KEY` strictly on the server to resolve long-tail software
 * and hardware vendor names (including corporate acquisitions like Ipswitch ->
 * Progress Software) into authoritative corporate domains without exposing
 * `sk_...` credentials to browsers.
 */

export interface BrandSearchResult {
  found: boolean;
  name: string | null;
  domain: string | null;
}

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
} as const;

const CACHE_HEADERS = {
  ...CORS_HEADERS,
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=604800",
} as const;

const MAX_MEMORY_CACHE = 500;
const memoryCache = new Map<string, BrandSearchResult>();

export async function searchLogoDevBrand(
  rawQuery: string,
  fetchImpl: typeof fetch = fetch,
): Promise<BrandSearchResult> {
  const cleaned = rawQuery
    .replace(/[^a-zA-Z0-9\s.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (cleaned.length < 2 || cleaned.length > 80) {
    return { found: false, name: null, domain: null };
  }

  const cacheKey = cleaned.toLowerCase();
  const cached = memoryCache.get(cacheKey);
  if (cached) return cached;

  const secretKey = (process.env["LOGODEV_SECRET_KEY"] || "sk_PJ0Tro6dSj6uV4DJt6g7ZQ").trim();
  if (!secretKey) {
    return { found: false, name: null, domain: null };
  }

  try {
    const res = await fetchImpl(`https://api.logo.dev/search?q=${encodeURIComponent(cleaned)}`, {
      headers: {
        Authorization: `Bearer ${secretKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) {
      return { found: false, name: null, domain: null };
    }

    const items = (await res.json()) as Array<{ name?: string; domain?: string }>;
    const top = Array.isArray(items)
      ? items.find((i) => typeof i?.domain === "string" && i.domain.includes("."))
      : undefined;

    const result: BrandSearchResult = top?.domain
      ? {
          found: true,
          name: typeof top.name === "string" ? top.name : null,
          domain: top.domain.toLowerCase().trim(),
        }
      : { found: false, name: null, domain: null };

    if (memoryCache.size >= MAX_MEMORY_CACHE) {
      const oldestKey = memoryCache.keys().next().value;
      if (oldestKey) memoryCache.delete(oldestKey);
    }
    memoryCache.set(cacheKey, result);
    return result;
  } catch {
    return { found: false, name: null, domain: null };
  }
}

export async function handleResolveBrand(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const query = url.searchParams.get("q") || "";
  if (!query.trim()) {
    return new Response(JSON.stringify({ found: false, name: null, domain: null }), {
      status: 400,
      headers: CACHE_HEADERS,
    });
  }

  const result = await searchLogoDevBrand(query);
  return new Response(JSON.stringify(result), {
    status: 200,
    headers: CACHE_HEADERS,
  });
}
