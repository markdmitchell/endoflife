import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { inferVendorDisplayName } from "@/lib/brand-logo";

export type CatalogProduct = Pick<Tables<"products">, "id" | "name" | "slug"> &
  Partial<Omit<Tables<"products">, "id" | "name" | "slug">> & {
    release_cycles: Array<
      Pick<Tables<"release_cycles">, "cycle"> &
        Partial<Omit<Tables<"release_cycles">, "cycle">> & { latest_release?: string }
    >;
  };

export type LifecycleStatus = "supported" | "approaching_eol" | "end_of_life";

export interface CatalogStats {
  products: number;
  cycles: number;
  provenance: number;
}

export const DEFAULT_CATALOG_STATS: CatalogStats = {
  products: 4138,
  cycles: 11277,
  provenance: 40332,
};

const STATS_STORAGE_KEY = "endoflife_catalog_stats_v2";

export function getCachedCatalogStats(): CatalogStats {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const stored = localStorage.getItem(STATS_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as Partial<CatalogStats>;
        if (
          typeof parsed?.products === "number" &&
          typeof parsed?.cycles === "number" &&
          typeof parsed?.provenance === "number"
        ) {
          return {
            products: parsed.products,
            cycles: parsed.cycles,
            provenance: parsed.provenance,
          };
        }
      }
    } catch {
      // ignore
    }
  }
  return DEFAULT_CATALOG_STATS;
}

export async function getCatalogStats(): Promise<CatalogStats> {
  try {
    const [prodRes, cycRes, provRes] = await Promise.all([
      supabase.from("products").select("*", { count: "exact", head: true }),
      supabase.from("release_cycles").select("*", { count: "exact", head: true }),
      supabase
        .from("provenance_records")
        .select("*", { count: "exact", head: true })
        .gte("confidence_score", 0.5),
    ]);

    const cached = getCachedCatalogStats();
    const stats: CatalogStats = {
      products: prodRes.count ?? cached.products,
      cycles: cycRes.count ?? cached.cycles,
      provenance: provRes.count ?? cached.provenance,
    };

    if (typeof window !== "undefined" && window.localStorage) {
      try {
        localStorage.setItem(STATS_STORAGE_KEY, JSON.stringify(stats));
      } catch {
        // ignore
      }
    }

    return stats;
  } catch (err) {
    console.warn("Could not retrieve real-time catalog stats, using cached fallback:", err);
    return getCachedCatalogStats();
  }
}

export function formatVendorDisplay(
  vendor: string | null | undefined,
  slug = "",
  name = "",
): string {
  const trimmed = (vendor ?? "").trim();
  if (trimmed && trimmed.toLowerCase() !== "community") {
    return trimmed;
  }
  const inferred = inferVendorDisplayName(slug, name);
  if (inferred) return inferred;
  return "Open Source";
}

export function extractProductTags(
  rawDesc: string | null | undefined,
  category?: string | null,
  slug = "",
): string[] {
  const friendlyCat = formatCategoryName(category);
  if (rawDesc) {
    const trimmed = rawDesc.trim();
    if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((t) => String(t).toLowerCase());
        }
      } catch {
        // ignore malformed JSON tag arrays
      }
    }
  }
  const base = [friendlyCat.toLowerCase()];
  if (slug) base.push(slug.replace(/-/g, " "));
  return Array.from(new Set(base.filter(Boolean)));
}

export function cleanProductDescription(
  rawDesc: string | null | undefined,
  name: string,
  category?: string | null,
): string {
  const fallback = `${name} (${formatCategoryName(category)}) release cycles, support windows, and end-of-life schedule.`;
  if (!rawDesc) return fallback;
  const trimmed = rawDesc.trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    return fallback;
  }
  return trimmed;
}

export function daysUntilDateUtc(dateStr: string | null | undefined): number | null {
  if (!dateStr) return null;
  const match = dateStr.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const targetUtc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(targetUtc)) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

export const HOME_FEATURED_SLUGS = [
  "python",
  "nodejs",
  "ubuntu",
  "postgresql",
  "kubernetes",
  "dotnet",
  "rhel",
  "windows-server",
  "php",
  "go",
  "debian",
  "mysql",
] as const;

export interface UpcomingEolHighlight {
  productId: number;
  name: string;
  slug: string;
  vendor: string;
  homepageUrl: string | null;
  cycle: string;
  eolDate: string;
  daysLeft: number;
}

export interface HomeHighlightsData {
  stats: CatalogStats;
  featuredProducts: Awaited<ReturnType<typeof getCatalog>>;
  upcomingDeadlines: UpcomingEolHighlight[];
}

/**
 * Lightweight SSR-safe loader (~15 KB) for the `/` landing page so initial SSR
 * renders the 180-day EOL radar, featured runtimes, and KPI stats immediately
 * without waiting on a 4,000-row full catalog transfer.
 */
export async function getHomeHighlights(): Promise<HomeHighlightsData> {
  const now = new Date();
  const todayUtcMs = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const todayIso = new Date(todayUtcMs).toISOString().slice(0, 10);
  const horizonIso = new Date(todayUtcMs + 180 * 86_400_000).toISOString().slice(0, 10);

  const [stats, featuredRes, upcomingRes] = await Promise.all([
    getCatalogStats(),
    supabase
      .from("products")
      .select(CATALOG_SELECT_FIELDS)
      .in("slug", [...HOME_FEATURED_SLUGS]),
    supabase
      .from("release_cycles")
      .select("cycle, eol_date, products!inner(id, name, slug, vendor, homepage_url)")
      .gte("eol_date", todayIso)
      .lte("eol_date", horizonIso)
      .order("eol_date", { ascending: true })
      .limit(12),
  ]);

  const rawFeatured = Array.isArray(featuredRes.data) ? featuredRes.data : [];
  const bySlug = new Map(
    rawFeatured.map((p) => [
      p.slug,
      {
        ...p,
        vendor: formatVendorDisplay(p.vendor, p.slug, p.name),
        release_cycles: (Array.isArray(p.release_cycles) ? p.release_cycles : []).map((c) => ({
          ...c,
          status: resolveCycleStatus(c),
        })),
      },
    ]),
  );

  const featuredProducts = HOME_FEATURED_SLUGS.map((s) => bySlug.get(s)).filter(
    (p): p is NonNullable<typeof p> => Boolean(p),
  );

  const seenUpcoming = new Set<string>();
  const upcomingDeadlines: UpcomingEolHighlight[] = [];
  for (const row of Array.isArray(upcomingRes.data) ? upcomingRes.data : []) {
    const prod = Array.isArray(row.products) ? row.products[0] : row.products;
    if (!prod || !row.eol_date) continue;
    const key = `${prod.id}:${row.cycle}`;
    if (seenUpcoming.has(key)) continue;
    seenUpcoming.add(key);
    const daysLeft = daysUntilDateUtc(row.eol_date);
    if (daysLeft === null || daysLeft < 0 || daysLeft > 180) continue;

    upcomingDeadlines.push({
      productId: prod.id,
      name: prod.name,
      slug: prod.slug,
      vendor: formatVendorDisplay(prod.vendor, prod.slug, prod.name),
      homepageUrl: prod.homepage_url,
      cycle: row.cycle,
      eolDate: row.eol_date,
      daysLeft,
    });
    if (upcomingDeadlines.length >= 9) break;
  }

  return {
    stats,
    featuredProducts,
    upcomingDeadlines,
  };
}

/**
 * Generates Schema.org `SoftwareApplication` JSON-LD structured data for `/product/$slug`.
 */
export function buildProductJsonLd(
  product: {
    name: string;
    slug: string;
    vendor?: string | null;
    category?: string | null;
    description?: string | null;
    homepage_url?: string | null;
    release_cycles?: Array<{
      cycle: string;
      release_date?: string | null;
      eol_date?: string | null;
      latest_version?: string | null;
      status?: string | null;
    }>;
  },
  canonicalUrl: string,
): Record<string, unknown> {
  const cycles = Array.isArray(product.release_cycles)
    ? [...product.release_cycles].sort((a, b) =>
        (b.release_date ?? "").localeCompare(a.release_date ?? ""),
      )
    : [];
  const latest = cycles[0];
  const vendorName = formatVendorDisplay(product.vendor, product.slug, product.name);
  const desc = cleanProductDescription(product.description, product.name, product.category);

  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: product.name,
    url: canonicalUrl,
    applicationCategory: formatCategoryName(product.category),
    operatingSystem: "Cross-platform",
    description: desc,
    ...(latest?.latest_version || latest?.cycle
      ? { softwareVersion: latest.latest_version || latest.cycle }
      : {}),
    ...(latest?.release_date ? { datePublished: latest.release_date } : {}),
    ...(product.homepage_url ? { sameAs: product.homepage_url } : {}),
    publisher: {
      "@type": "Organization",
      name: vendorName,
    },
  };
}

const CATALOG_SELECT_FIELDS =
  "id, name, slug, vendor, category, homepage_url, release_cycles(id, cycle, release_date, eol_date, status, latest_version)";

export async function getCatalog() {
  const batches = await Promise.all([
    supabase.from("products").select(CATALOG_SELECT_FIELDS).order("name").range(0, 999),
    supabase.from("products").select(CATALOG_SELECT_FIELDS).order("name").range(1000, 1999),
    supabase.from("products").select(CATALOG_SELECT_FIELDS).order("name").range(2000, 2999),
    supabase.from("products").select(CATALOG_SELECT_FIELDS).order("name").range(3000, 3999),
    supabase.from("products").select(CATALOG_SELECT_FIELDS).order("name").range(4000, 4999),
  ]);

  const all: NonNullable<(typeof batches)[number]["data"]> = [];
  for (const b of batches) {
    if (b.data) all.push(...b.data);
  }

  const seen = new Set<number>();
  const deduped = all
    .filter((p) => {
      if (!p || seen.has(p.id as number)) return false;
      seen.add(p.id as number);
      return true;
    })
    .map((p) => {
      const rawCycles = Array.isArray(p.release_cycles) ? p.release_cycles : [];
      const normalizedCycles = rawCycles.map((c) => ({
        ...c,
        status: resolveCycleStatus(c),
      }));
      return {
        ...p,
        vendor: formatVendorDisplay(p.vendor, p.slug, p.name),
        release_cycles: normalizedCycles,
      };
    });

  // Prioritize products that have release cycles over empty stubs
  deduped.sort((a, b) => {
    const aCount = Array.isArray(a.release_cycles) ? a.release_cycles.length : 0;
    const bCount = Array.isArray(b.release_cycles) ? b.release_cycles.length : 0;
    if (aCount > 0 && bCount === 0) return -1;
    if (aCount === 0 && bCount > 0) return 1;
    return ((a.name as string) || "").localeCompare((b.name as string) || "");
  });

  return deduped;
}

export async function getProduct(slug: string) {
  const { data: initialData, error } = await supabase
    .from("products")
    .select("*, release_cycles(*), data_sources(*)")
    .eq("slug", slug)
    .maybeSingle();

  if (error) throw error;
  let data = initialData;

  // If product not found or has 0 release cycles, check known aliases or canonical products by name
  if (!data || !data.release_cycles || data.release_cycles.length === 0) {
    const aliasMap: Record<string, string> = {
      "microsoft-windows": "windows",
      "microsoft-office": "office",
      "microsoft-exchange-server": "exchange-server",
      "microsoft-visual-studio": "visual-studio",
      "microsoft-sql-server": "mssqlserver",
      "joomla-joomla!": "joomla",
    };

    const targetSlug = aliasMap[slug] || slug.replace(/^microsoft-/, "");
    if (targetSlug !== slug) {
      const { data: aliasData } = await supabase
        .from("products")
        .select("*, release_cycles(*), data_sources(*)")
        .eq("slug", targetSlug)
        .maybeSingle();

      if (aliasData && aliasData.release_cycles && aliasData.release_cycles.length > 0) {
        data = aliasData;
      }
    }

    // If still no cycles, attempt lookup by matching name for products that HAVE cycles
    if (data && (!data.release_cycles || data.release_cycles.length === 0)) {
      const { data: namedMatch } = await supabase
        .from("products")
        .select("*, release_cycles(*), data_sources(*)")
        .eq("name", data.name)
        .neq("id", data.id)
        .limit(5);

      const withCycles = (namedMatch || []).find(
        (p) => p.release_cycles && p.release_cycles.length > 0,
      );
      if (withCycles) {
        data = withCycles;
      }
    }
  }

  // Enrich with provenance record
  if (data) {
    const { data: prov } = await supabase
      .from("provenance_records")
      .select("*")
      .eq("entity_type", "product")
      .eq("entity_id", data.id)
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();

    const dynamicCycles = Array.isArray(data.release_cycles)
      ? data.release_cycles.map((c) => ({
          ...c,
          status: resolveCycleStatus(c),
        }))
      : [];

    return {
      ...data,
      vendor: formatVendorDisplay(data.vendor, data.slug, data.name),
      release_cycles: dynamicCycles,
      provenance: prov || null,
    };
  }

  return null;
}

const SOURCES_STORAGE_KEY = "endoflife_data_sources_v1";

export function getCachedSources() {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      const stored = localStorage.getItem(SOURCES_STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
  }
  return [];
}

export async function getSources() {
  try {
    const { data, error } = await supabase.from("data_sources").select("*").order("name");
    if (error) throw error;
    if (data && typeof window !== "undefined" && window.localStorage) {
      try {
        localStorage.setItem(SOURCES_STORAGE_KEY, JSON.stringify(data));
      } catch {
        // ignore
      }
    }
    return data ?? [];
  } catch (err) {
    console.warn("Could not retrieve sources, using cached:", err);
    return getCachedSources();
  }
}

export interface EnrichedProvenanceRecord {
  id: number;
  entity_type: string;
  entity_id: number;
  source_name: string;
  source_url: string | null;
  fetched_at: string;
  confidence_score: number;
  license: string | null;
  notes: string;
  productName: string | null;
  productSlug: string | null;
  productVendor: string | null;
  productHomepageUrl: string | null;
  cycleLabel: string | null;
}

export async function getProvenance(options?: {
  source?: string;
  entityType?: string;
  limit?: number;
}): Promise<EnrichedProvenanceRecord[]> {
  let query = supabase.from("provenance_records").select("*");
  if (options?.source && options.source !== "all") {
    query = query.eq("source_name", options.source);
  }
  if (options?.entityType && options.entityType !== "all") {
    query = query.eq("entity_type", options.entityType);
  }
  const { data, error } = await query
    .order("id", { ascending: false })
    .limit(options?.limit ?? 500);
  if (error) throw error;
  const rows = data ?? [];
  if (rows.length === 0) return [];

  const productEntityIds = Array.from(
    new Set(rows.filter((r) => r.entity_type === "product").map((r) => r.entity_id)),
  ).slice(0, 300);
  const cycleEntityIds = Array.from(
    new Set(rows.filter((r) => r.entity_type === "release_cycle").map((r) => r.entity_id)),
  ).slice(0, 300);

  const [prodRes, cycRes] = await Promise.all([
    productEntityIds.length > 0
      ? supabase
          .from("products")
          .select("id, name, slug, vendor, homepage_url")
          .in("id", productEntityIds)
      : Promise.resolve({ data: [] }),
    cycleEntityIds.length > 0
      ? supabase
          .from("release_cycles")
          .select("id, cycle, products(id, name, slug, vendor, homepage_url)")
          .in("id", cycleEntityIds)
      : Promise.resolve({ data: [] }),
  ]);

  const prodMap = new Map<
    number,
    { name: string; slug: string; vendor: string; homepage_url: string | null }
  >();
  for (const p of Array.isArray(prodRes.data) ? prodRes.data : []) {
    prodMap.set(p.id, {
      name: p.name,
      slug: p.slug,
      vendor: formatVendorDisplay(p.vendor, p.slug, p.name),
      homepage_url: p.homepage_url,
    });
  }

  const cycMap = new Map<
    number,
    {
      cycle: string;
      product: { name: string; slug: string; vendor: string; homepage_url: string | null } | null;
    }
  >();
  for (const c of Array.isArray(cycRes.data) ? cycRes.data : []) {
    const rawProd = Array.isArray(c.products) ? c.products[0] : c.products;
    cycMap.set(c.id, {
      cycle: c.cycle,
      product: rawProd
        ? {
            name: rawProd.name,
            slug: rawProd.slug,
            vendor: formatVendorDisplay(rawProd.vendor, rawProd.slug, rawProd.name),
            homepage_url: rawProd.homepage_url,
          }
        : null,
    });
  }

  return rows.map((r) => {
    if (r.entity_type === "product") {
      const p = prodMap.get(r.entity_id);
      return {
        ...r,
        productName: p?.name ?? null,
        productSlug: p?.slug ?? null,
        productVendor: p?.vendor ?? null,
        productHomepageUrl: p?.homepage_url ?? null,
        cycleLabel: null,
      };
    }
    if (r.entity_type === "release_cycle") {
      const c = cycMap.get(r.entity_id);
      return {
        ...r,
        productName: c?.product?.name ?? null,
        productSlug: c?.product?.slug ?? null,
        productVendor: c?.product?.vendor ?? null,
        productHomepageUrl: c?.product?.homepage_url ?? null,
        cycleLabel: c?.cycle ?? null,
      };
    }
    return {
      ...r,
      productName: null,
      productSlug: null,
      productVendor: null,
      productHomepageUrl: null,
      cycleLabel: null,
    };
  });
}

export async function getProvenanceSources(): Promise<string[]> {
  const { data: rpcData, error: rpcErr } = await supabase.rpc("get_provenance_sources");
  if (!rpcErr && rpcData && Array.isArray(rpcData) && rpcData.length > 0) {
    return rpcData.map((r: { source_name: string }) => r.source_name);
  }
  const { data: sources } = await supabase.from("data_sources").select("name").order("name");
  return (sources ?? []).map((s) => s.name);
}

export const CATEGORY_FRIENDLY_NAMES: Record<string, string> = {
  app: "Application",
  database: "Database",
  "defense-gots": "Defense GOTS",
  "desktop-app": "Desktop App",
  device: "Device",
  framework: "Framework",
  "healthcare-sys": "Healthcare System",
  lang: "Language",
  "niche-app": "Niche App",
  os: "Operating System",
  "security-tool": "Security Tool",
  "server-app": "Server App",
  service: "Service",
  standard: "Standard",
};

export function formatCategoryName(category?: string | null): string {
  if (!category) return "Uncategorized";
  const key = category.toLowerCase().trim();
  return CATEGORY_FRIENDLY_NAMES[key] || category;
}

export const STATUS_EXPLANATIONS = {
  supported: {
    title: "Supported",
    short: "Supported",
    description:
      "Active vendor maintenance. Regular patches and updates continue (> 365 days to EOL or unannounced).",
  },
  approaching_eol: {
    title: "Action Needed",
    short: "Action Needed",
    description:
      "Approaching End of Life within 12 months (< 365 days) or in extended support. Plan migration or upgrade.",
  },
  end_of_life: {
    title: "End of Life (EOL)",
    short: "End of Life",
    description:
      "Official vendor support and security updates have ceased (EOL date has passed). Poses vulnerability and compliance risks.",
  },
} as const;

export function resolveCycleStatus(cycle: {
  status?: LifecycleStatus | string | null;
  eol_date?: string | null;
}): LifecycleStatus {
  if (cycle.eol_date) {
    const trimmed = cycle.eol_date.trim();
    const dateStr = trimmed.includes("T") ? trimmed : `${trimmed}T00:00:00`;
    const eol = new Date(dateStr);
    if (!isNaN(eol.getTime())) {
      const now = new Date();
      if (eol < now) return "end_of_life";
      const inOneYear = new Date();
      inOneYear.setDate(inOneYear.getDate() + 365);
      if (eol <= inOneYear) return "approaching_eol";
      return "supported";
    }
  }
  return (cycle.status as LifecycleStatus) || "supported";
}

export function statusLabel(status: LifecycleStatus) {
  if (status === "end_of_life") return "End of life";
  if (status === "approaching_eol") return "Action needed";
  return "Supported";
}

export function formatDate(value: string | null) {
  if (!value) return "Not published";
  try {
    const trimmed = value.trim();
    const dateStr = trimmed.includes("T") ? trimmed : `${trimmed}T00:00:00`;
    const d = new Date(dateStr);
    if (!isNaN(d.getTime())) {
      return new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(d);
    }
    const fallback = new Date(trimmed);
    if (!isNaN(fallback.getTime())) {
      return new Intl.DateTimeFormat("en", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }).format(fallback);
    }
    return trimmed;
  } catch {
    return value;
  }
}
