/**
 * Public Read-Only JSON API Engine (/api/v1/products and /api/v1/products/:slug)
 *
 * Provides high-speed, unauthenticated REST API responses for DevOps, CI/CD,
 * security scanners, and developers querying product lifecycle intelligence.
 */

import { supabase } from "@/integrations/supabase/client";
import {
  cleanProductDescription,
  extractProductTags,
  formatVendorDisplay,
  resolveCycleStatus,
  type LifecycleStatus,
} from "@/lib/catalog";
import {
  analyzeProductCadence,
  predictCycleEol,
  type PredictedEolAdvisory,
  type ProductCadenceSummary,
} from "@/lib/predictive-eol";
import { getThreatIntel } from "@/lib/threat-intel";
import { resolveCanonicalSlug, SITE_URL } from "@/lib/seo";

export const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
} as const;

export const JSON_CACHE_HEADERS = {
  ...CORS_HEADERS,
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=300, s-maxage=3600, stale-while-revalidate=86400",
} as const;

export interface ApiProductSummary {
  id: number;
  name: string;
  slug: string;
  vendor: string;
  category: string;
  homepageUrl: string | null;
  activeCyclesCount: number;
  latestCycle: string | null;
  latestVersion: string | null;
  overallStatus: LifecycleStatus;
  nextEolDate: string | null;
  canonicalUrl: string;
  apiUrl: string;
}

export interface ApiCycleDetail {
  cycle: string;
  releaseDate: string | null;
  eolDate: string | null;
  supportEnd: string | null;
  latestVersion: string | null;
  latestReleaseDate: string | null;
  status: LifecycleStatus;
  isLts: boolean;
  daysToEol: number | null;
  predictedEol?: PredictedEolAdvisory | null;
}

export interface ApiProductDetail {
  id: number;
  name: string;
  slug: string;
  canonicalSlug: string;
  vendor: string;
  category: string;
  description: string | null;
  tags?: string[];
  homepageUrl: string | null;
  canonicalUrl: string;
  provenance: {
    sourceName: string;
    sourceUrl: string | null;
    confidence: number;
  } | null;
  cadenceSummary?: ProductCadenceSummary | null;
  cycles: ApiCycleDetail[];
  threatIntel: {
    hasCisaKev: boolean;
    cveCount: {
      critical: number;
      high: number;
      medium: number;
    };
    knownExploitedCves: Array<{
      cveId: string;
      summary: string;
      cvss: number;
      dateAddedToKev: string;
      ransomwareUse: boolean;
      requiredAction: string;
    }>;
    complianceImpacts: Array<{
      standard: string;
      section: string;
      title: string;
      mandate: string;
      auditRisk: string;
    }>;
    commercialBridge: {
      provider: string;
      programName: string;
      supportedUntil: string;
      costModel: string;
      coverageSummary: string;
      vendorUrl: string;
    } | null;
    recommendedUpgrade: {
      targetVersion: string;
      targetCycle: string;
      ltsStatus: string;
      breakingChangesSummary: string;
      migrationGuideUrl?: string;
    };
  };
}

/**
 * Handles GET /api/v1/products with filtering and pagination
 */
export async function handleGetProducts(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const search = url.searchParams.get("search") || url.searchParams.get("q") || "";
  const category = url.searchParams.get("category") || "";
  const vendor = url.searchParams.get("vendor") || "";
  const statusFilter = url.searchParams.get("status") || "";
  const limitParam = parseInt(url.searchParams.get("limit") || "50", 10);
  const offsetParam = parseInt(url.searchParams.get("offset") || "0", 10);

  const limit = Math.max(1, Math.min(250, isNaN(limitParam) ? 50 : limitParam));
  const offset = Math.max(0, isNaN(offsetParam) ? 0 : offsetParam);

  try {
    let query = supabase
      .from("products")
      .select(
        "id, name, slug, vendor, category, homepage_url, release_cycles(id, cycle, release_date, eol_date, status, latest_version)",
        { count: "exact" },
      );

    if (search.trim()) {
      query = query.ilike("name", `%${search.trim()}%`);
    }
    if (category.trim()) {
      query = query.eq("category", category.trim().toLowerCase());
    }
    if (vendor.trim()) {
      query = query.ilike("vendor", `%${vendor.trim()}%`);
    }

    query = query.order("name", { ascending: true }).range(offset, offset + limit - 1);

    const { data: rows, count, error } = await query;
    if (error) {
      return new Response(
        JSON.stringify({
          apiVersion: "1.0",
          error: "Database query failed",
          detail: error.message,
        }),
        { status: 500, headers: JSON_CACHE_HEADERS },
      );
    }

    const products: ApiProductSummary[] = (rows || []).map((row) => {
      const cycles = Array.isArray(row.release_cycles) ? row.release_cycles : [];
      const computedCycles = cycles.map((c) => ({
        ...c,
        computedStatus: resolveCycleStatus(c),
      }));

      // Find overall status: if any cycle is approaching_eol -> approaching_eol, if all EOL -> end_of_life, else supported
      let overallStatus: LifecycleStatus = "supported";
      if (computedCycles.length > 0) {
        const hasSupported = computedCycles.some((c) => c.computedStatus === "supported");
        const hasActionNeeded = computedCycles.some((c) => c.computedStatus === "approaching_eol");
        const allEol = computedCycles.every((c) => c.computedStatus === "end_of_life");
        if (allEol) overallStatus = "end_of_life";
        else if (hasActionNeeded) overallStatus = "approaching_eol";
        else if (hasSupported) overallStatus = "supported";
      }

      // Find upcoming next EOL date (future date closest to today)
      const now = new Date();
      const futureEols = computedCycles
        .filter((c) => c.eol_date && new Date(c.eol_date) >= now)
        .sort((a, b) => new Date(a.eol_date!).getTime() - new Date(b.eol_date!).getTime());

      const nextEolDate = futureEols[0]?.eol_date ?? null;

      // Sort cycles by release_date descending for latest version
      const sortedCycles = [...computedCycles].sort((a, b) =>
        (b.release_date || "").localeCompare(a.release_date || ""),
      );
      const latest = sortedCycles[0];

      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        vendor: formatVendorDisplay(row.vendor, row.slug, row.name),
        category: row.category,
        homepageUrl: row.homepage_url,
        activeCyclesCount: computedCycles.filter((c) => c.computedStatus !== "end_of_life").length,
        latestCycle: latest?.cycle ?? null,
        latestVersion: latest?.latest_version ?? null,
        overallStatus,
        nextEolDate,
        canonicalUrl: `${SITE_URL}/product/${row.slug}`,
        apiUrl: `${SITE_URL}/api/v1/products/${row.slug}`,
      };
    });

    // If status filter was applied post-query
    const filteredProducts = statusFilter
      ? products.filter((p) => p.overallStatus === statusFilter)
      : products;

    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        total: count ?? filteredProducts.length,
        limit,
        offset,
        count: filteredProducts.length,
        products: filteredProducts,
      }),
      { status: 200, headers: JSON_CACHE_HEADERS },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        error: "Internal server error",
        detail: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers: JSON_CACHE_HEADERS },
    );
  }
}

/**
 * Handles GET /api/v1/products/:slug
 */
export async function handleGetProductBySlug(slugParam: string): Promise<Response> {
  if (!slugParam) {
    return new Response(
      JSON.stringify({ apiVersion: "1.0", error: "Missing product slug parameter" }),
      { status: 400, headers: JSON_CACHE_HEADERS },
    );
  }

  const rawSlug = slugParam.trim().toLowerCase();
  const canonicalSlug = resolveCanonicalSlug(rawSlug);

  try {
    // 1. Fetch product by exact slug or canonical slug
    let { data: product } = await supabase
      .from("products")
      .select("*, release_cycles(*), data_sources(*)")
      .eq("slug", rawSlug)
      .maybeSingle();

    if (!product && canonicalSlug !== rawSlug) {
      const { data: canonicalProduct } = await supabase
        .from("products")
        .select("*, release_cycles(*), data_sources(*)")
        .eq("slug", canonicalSlug)
        .maybeSingle();
      product = canonicalProduct;
    }

    // Fallback: If still no product or 0 cycles, try canonical lookup
    if (!product || !product.release_cycles || product.release_cycles.length === 0) {
      const { data: aliasData } = await supabase
        .from("products")
        .select("*, release_cycles(*), data_sources(*)")
        .eq("slug", canonicalSlug)
        .maybeSingle();
      if (aliasData && aliasData.release_cycles && aliasData.release_cycles.length > 0) {
        product = aliasData;
      }
    }

    if (!product) {
      return new Response(
        JSON.stringify({
          apiVersion: "1.0",
          error: "Product not found",
          queriedSlug: rawSlug,
          canonicalSlug,
        }),
        { status: 404, headers: JSON_CACHE_HEADERS },
      );
    }

    // 2. Fetch provenance record
    const { data: prov } = await supabase
      .from("provenance_records")
      .select("source_name, source_url, confidence_score")
      .eq("entity_type", "product")
      .eq("entity_id", product.id)
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();

    // 3. Process release cycles
    const rawCycles = Array.isArray(product.release_cycles) ? product.release_cycles : [];
    const now = Date.now();

    const cycles: ApiCycleDetail[] = rawCycles
      .map((c) => {
        const computedStatus = resolveCycleStatus(c);
        let daysToEol: number | null = null;
        if (c.eol_date) {
          const diff = new Date(`${c.eol_date}T00:00:00`).getTime() - now;
          daysToEol = Math.ceil(diff / 86400000);
        }

        const isLts =
          Boolean(c.cycle && /lts|long-term|esr/i.test(c.cycle)) ||
          Boolean(c.latest_version && /lts/i.test(c.latest_version));

        const predictedEol = !c.eol_date ? predictCycleEol(c, rawCycles, product.slug) : null;

        return {
          cycle: c.cycle,
          releaseDate: c.release_date,
          eolDate: c.eol_date,
          supportEnd: c.support_end,
          latestVersion: c.latest_version,
          latestReleaseDate: c.latest_release_date,
          status: computedStatus,
          isLts,
          daysToEol,
          predictedEol,
        };
      })
      .sort((a, b) => (b.releaseDate || "").localeCompare(a.releaseDate || ""));

    const cadenceSummary = analyzeProductCadence(rawCycles, product.slug);

    // 4. Compute threat intel
    const hasEol = cycles.some((c) => c.status === "end_of_life");
    const latestVersion = cycles[0]?.latestVersion || cycles[0]?.cycle || "1.0";
    const threatIntel = getThreatIntel(product.name, latestVersion, hasEol);

    const payload: { apiVersion: string; product: ApiProductDetail } = {
      apiVersion: "1.0",
      product: {
        id: product.id,
        name: product.name,
        slug: product.slug,
        canonicalSlug: resolveCanonicalSlug(product.slug),
        vendor: formatVendorDisplay(product.vendor, product.slug, product.name),
        category: product.category,
        description: cleanProductDescription(product.description, product.name, product.category),
        tags: extractProductTags(product.description, product.category, product.slug),
        homepageUrl: product.homepage_url,
        canonicalUrl: `${SITE_URL}/product/${product.slug}`,
        provenance: prov
          ? {
              sourceName: prov.source_name,
              sourceUrl: prov.source_url,
              confidence: prov.confidence_score,
            }
          : product.data_sources
            ? {
                sourceName: product.data_sources.name,
                sourceUrl: product.data_sources.source_url,
                confidence: 1.0,
              }
            : null,
        cadenceSummary,
        cycles,
        threatIntel: {
          hasCisaKev: threatIntel.hasCisaKev,
          cveCount: threatIntel.cveCount,
          knownExploitedCves: threatIntel.knownExploitedCves,
          complianceImpacts: threatIntel.complianceImpacts,
          commercialBridge: threatIntel.commercialBridge
            ? {
                provider: threatIntel.commercialBridge.provider,
                programName: threatIntel.commercialBridge.programName,
                supportedUntil: threatIntel.commercialBridge.supportedUntil,
                costModel: threatIntel.commercialBridge.costModel,
                coverageSummary: threatIntel.commercialBridge.coverageSummary,
                vendorUrl: threatIntel.commercialBridge.vendorUrl,
              }
            : null,
          recommendedUpgrade: threatIntel.recommendedUpgrade,
        },
      },
    };

    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: JSON_CACHE_HEADERS,
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        error: "Internal server error",
        detail: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers: JSON_CACHE_HEADERS },
    );
  }
}
