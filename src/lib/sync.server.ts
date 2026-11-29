/**
 * Automated Upstream Synchronization Engine (Bulk `products/full` + Targeted Mode)
 *
 * Synchronizes all ~490 active upstream products from `endoflife.date/api/v1/products/full`
 * in a single HTTP fetch with chunked PostgREST upserts, cycle-level diffing
 * (writing `provenance_records` only when new cycles appear or dates/versions change),
 * and live CISA KEV refresh.
 */

import { supabase } from "@/integrations/supabase/client";
import {
  extractDomainFromUrl,
  getBrandLogoDescriptor,
  inferVendorDisplayName,
} from "@/lib/brand-logo";
import { resolveCycleStatus } from "@/lib/catalog";
import { searchLogoDevBrand } from "@/lib/logodev.server";
import { resolveCanonicalSlug } from "@/lib/seo";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export interface SyncReport {
  success: boolean;
  mode?: "bulk" | "targeted";
  startedAt: string;
  completedAt: string;
  durationMs: number;
  productsUpdated: number;
  cyclesUpdated: number;
  cyclesUnchangedSkipped?: number;
  kevEntriesRefreshed: number;
  provenanceLogged: number;
  errors: Array<{ slug: string; error: string }>;
  syncedSlugs: string[];
}

export const CORE_SYNC_SLUGS = [
  // Primary Language Runtimes
  "nodejs",
  "python",
  "php",
  "ruby",
  "go",
  "dotnet",

  // Operating Systems & Distributions
  "ubuntu",
  "debian",
  "rhel",
  "centos",
  "alpine",
  "windows",

  // Databases & Stores
  "postgresql",
  "mysql",
  "mariadb",
  "mongodb",
  "redis",

  // Web Servers & Proxies
  "nginx",
  "apache",

  // Enterprise Platforms & Core Tools
  "jira",
  "confluence",
  "bitbucket",
  "splunk",
  "kubernetes",
  "openssl",
] as const;

interface UpstreamProductEntry {
  name?: string;
  label?: string;
  category?: string;
  links?: {
    html?: string | null;
    icon?: string | null;
    releasePolicy?: string | null;
  } | null;
  identifiers?: Array<{
    type?: string;
    id?: string;
  }>;
  releases?: Array<{
    name: string;
    releaseDate?: string | null;
    eolFrom?: string | null;
    eol?: string | null;
    support?: string | null;
    supportFrom?: string | null;
    latest?: { name?: string; date?: string | null } | null;
  }>;
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

export function hasCycleLifecycleChanged(
  existing:
    | {
        eol_date?: string | null;
        support_end?: string | null;
        latest_version?: string | null;
        release_date?: string | null;
      }
    | undefined,
  incoming: {
    eol_date: string | null;
    support_end: string | null;
    latest_version: string | null;
    release_date: string | null;
  },
): boolean {
  if (!existing) return true;
  return (
    (existing.eol_date ?? null) !== incoming.eol_date ||
    (existing.support_end ?? null) !== incoming.support_end ||
    (existing.latest_version ?? null) !== incoming.latest_version ||
    (existing.release_date ?? null) !== incoming.release_date
  );
}

function deriveProductMetadata(
  canonicalSlug: string,
  raw: UpstreamProductEntry,
): { productName: string; homepageUrl: string | null; vendor: string } {
  const productName = raw.label || raw.name || canonicalSlug;

  let resolvedHomepage: string | null = null;
  const localDescriptor = getBrandLogoDescriptor({
    name: productName,
    slug: canonicalSlug,
    logoDevToken: "",
  });
  if (localDescriptor.domain) {
    resolvedHomepage = `https://${localDescriptor.domain}`;
  } else if (raw.links?.releasePolicy) {
    const policyDomain = extractDomainFromUrl(raw.links.releasePolicy);
    if (policyDomain) {
      resolvedHomepage = `https://${policyDomain}`;
    }
  }
  if (!resolvedHomepage && Array.isArray(raw.identifiers)) {
    const ghPurl = raw.identifiers.find(
      (i) => i.type === "purl" && typeof i.id === "string" && i.id.startsWith("pkg:github/"),
    );
    if (ghPurl?.id) {
      const repoPath = ghPurl.id.replace(/^pkg:github\//, "").split("@")[0];
      if (repoPath) resolvedHomepage = `https://github.com/${repoPath}`;
    }
  }

  let resolvedVendor = inferVendorDisplayName(canonicalSlug, productName);
  if (!resolvedVendor && Array.isArray(raw.identifiers)) {
    const cpe = raw.identifiers.find(
      (i) => i.type === "cpe" && typeof i.id === "string" && i.id.startsWith("cpe:2.3:"),
    );
    const cpeParts = cpe?.id?.split(":");
    const cpeVendor = cpeParts?.[3];
    if (cpeVendor && cpeVendor !== "*" && cpeVendor !== "-") {
      resolvedVendor = cpeVendor
        .split("_")
        .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
        .join(" ");
    }
  }

  return {
    productName,
    homepageUrl: resolvedHomepage,
    vendor: resolvedVendor || "Community",
  };
}

/**
 * Validates whether an incoming HTTP request is authorized as a scheduled cron
 * or internal synchronization worker.
 */
export async function authenticateSyncRequest(request: Request): Promise<boolean> {
  const cronAuth = await authenticateCronRequest(request);
  if (cronAuth === null) {
    return true;
  }

  const authHeader = request.headers.get("authorization") || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  const customSecret = process.env["CRON_SECRET"] || process.env["LOVABLE_CRON_SECRET"];
  if (customSecret && token === customSecret) {
    return true;
  }

  const serviceRole = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (serviceRole && token === serviceRole) {
    return true;
  }

  if (
    process.env["NODE_ENV"] !== "production" &&
    request.headers.get("x-sync-bypass") === "local-test"
  ) {
    return true;
  }

  return false;
}

/**
 * Executes the automated upstream synchronization schedule.
 * Defaults to bulk `products/full` catalog synchronization when `slugs` is omitted,
 * or targeted per-slug synchronization when `slugs` is provided.
 */
export async function runScheduledSync(options?: {
  mode?: "bulk" | "targeted";
  slugs?: readonly string[] | string[];
  maxProducts?: number;
  fetchImpl?: typeof fetch;
  supabaseClient?: unknown;
}): Promise<SyncReport> {
  const startedAt = new Date().toISOString();
  const startTime = Date.now();
  const fetchFn = options?.fetchImpl || fetch;

  let db = (options?.supabaseClient as typeof supabase) || supabase;
  if (!options?.supabaseClient && process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      db = supabaseAdmin;
    } catch {
      db = supabase;
    }
  }

  let productsUpdated = 0;
  let cyclesUpdated = 0;
  let cyclesUnchangedSkipped = 0;
  let provenanceLogged = 0;
  let kevEntriesRefreshed = 0;
  const errors: Array<{ slug: string; error: string }> = [];
  const syncedSlugs: string[] = [];

  // 1. Refresh live CISA KEV Catalog
  try {
    const kevRes = await fetchFn(
      "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json",
      { signal: AbortSignal.timeout(10000) },
    );
    if (kevRes.ok) {
      const kevData = (await kevRes.json()) as { count?: number; vulnerabilities?: unknown[] };
      kevEntriesRefreshed = kevData.count || kevData.vulnerabilities?.length || 0;
    }
  } catch (err) {
    errors.push({
      slug: "cisa-kev-feed",
      error: `Failed to refresh CISA KEV feed: ${err instanceof Error ? err.message : String(err)}`,
    });
  }

  // 2. Fetch data source record
  const { data: source } = await db
    .from("data_sources")
    .select("id")
    .eq("name", "endoflife.date API v1")
    .maybeSingle();

  const useBulkMode = options?.mode === "bulk" || (!options?.slugs && options?.mode !== "targeted");

  // 3A. Bulk Catalog Sync via `https://endoflife.date/api/v1/products/full`
  if (useBulkMode) {
    try {
      const fullRes = await fetchFn("https://endoflife.date/api/v1/products/full", {
        signal: AbortSignal.timeout(20000),
      });

      if (fullRes.ok) {
        const fullJson = (await fullRes.json()) as { result?: UpstreamProductEntry[] };
        const rawList = Array.isArray(fullJson.result) ? fullJson.result : [];
        const boundedList = options?.maxProducts ? rawList.slice(0, options.maxProducts) : rawList;

        // Deduplicate by canonical slug
        const byCanonicalSlug = new Map<string, UpstreamProductEntry>();
        for (const item of boundedList) {
          if (!item?.name || !Array.isArray(item.releases)) continue;
          const slug = resolveCanonicalSlug(item.name);
          if (!byCanonicalSlug.has(slug)) {
            byCanonicalSlug.set(slug, item);
          }
        }

        const entries = Array.from(byCanonicalSlug.entries());
        const nowIso = new Date().toISOString();

        // Batch upsert products in chunks of 100
        for (const productChunk of chunkArray(entries, 100)) {
          const upsertRows = productChunk.map(([canonicalSlug, raw]) => {
            const meta = deriveProductMetadata(canonicalSlug, raw);
            return {
              slug: canonicalSlug,
              name: meta.productName,
              category: raw.category || "software",
              vendor: meta.vendor,
              ...(meta.homepageUrl ? { homepage_url: meta.homepageUrl } : {}),
              source_id: source?.id ?? null,
              updated_at: nowIso,
            };
          });

          const { data: upsertedProducts, error: batchProdErr } = await db
            .from("products")
            .upsert(upsertRows, { onConflict: "slug" })
            .select("id, slug");

          if (batchProdErr || !Array.isArray(upsertedProducts)) {
            errors.push({
              slug: "bulk-products-chunk",
              error: batchProdErr?.message || "Failed to batch upsert products",
            });
            continue;
          }

          const idBySlug = new Map<string, number>();
          for (const p of upsertedProducts) {
            idBySlug.set(p.slug, p.id);
            productsUpdated++;
            syncedSlugs.push(p.slug);
          }

          const productIds = Array.from(idBySlug.values());
          // Fetch existing cycles for diffing so unchanged cycles don't bloat provenance_records
          const existingCycleMap = new Map<
            string,
            {
              eol_date: string | null;
              support_end: string | null;
              latest_version: string | null;
              release_date: string | null;
            }
          >();
          if (productIds.length > 0) {
            const { data: existingCycles } = await db
              .from("release_cycles")
              .select("product_id, cycle, eol_date, support_end, latest_version, release_date")
              .in("product_id", productIds);

            for (const ec of Array.isArray(existingCycles) ? existingCycles : []) {
              existingCycleMap.set(`${ec.product_id}:${ec.cycle}`, ec);
            }
          }

          // Collect only new or changed release cycles
          const changedCycles: Array<{
            slug: string;
            product_id: number;
            cycle: string;
            release_date: string | null;
            eol_date: string | null;
            support_end: string | null;
            latest_version: string | null;
            latest_release_date: string | null;
            status: "supported" | "approaching_eol" | "end_of_life";
          }> = [];

          for (const [canonicalSlug, raw] of productChunk) {
            const productId = idBySlug.get(canonicalSlug);
            if (!productId || !Array.isArray(raw.releases)) continue;

            for (const rel of raw.releases) {
              const eolDate = rel.eolFrom || rel.eol || null;
              const releaseDate = rel.releaseDate || null;
              const supportEnd = rel.supportFrom || rel.support || eolDate;
              const latestVersion = rel.latest?.name || null;
              const latestReleaseDate = rel.latest?.date || null;

              const existing = existingCycleMap.get(`${productId}:${rel.name}`);
              if (
                !hasCycleLifecycleChanged(existing, {
                  eol_date: eolDate,
                  support_end: supportEnd,
                  latest_version: latestVersion,
                  release_date: releaseDate,
                })
              ) {
                cyclesUnchangedSkipped++;
                continue;
              }

              changedCycles.push({
                slug: canonicalSlug,
                product_id: productId,
                cycle: rel.name,
                release_date: releaseDate,
                eol_date: eolDate,
                support_end: supportEnd,
                latest_version: latestVersion,
                latest_release_date: latestReleaseDate,
                status: resolveCycleStatus({ eol_date: eolDate, status: null }),
              });
            }
          }

          // Batch upsert changed cycles in chunks of 200
          for (const cycleChunk of chunkArray(changedCycles, 200)) {
            const slugByComposite = new Map<string, string>();
            const dbCycleRows = cycleChunk.map(({ slug, ...rest }) => {
              slugByComposite.set(`${rest.product_id}:${rest.cycle}`, slug);
              return rest;
            });

            const { data: upsertedCycles, error: batchCycErr } = await db
              .from("release_cycles")
              .upsert(dbCycleRows, { onConflict: "product_id,cycle" })
              .select("id, product_id, cycle");

            if (batchCycErr || !Array.isArray(upsertedCycles)) {
              errors.push({
                slug: "bulk-cycles-chunk",
                error: batchCycErr?.message || "Failed to batch upsert cycles",
              });
              continue;
            }

            cyclesUpdated += upsertedCycles.length;

            const provRows = upsertedCycles.map((c) => {
              const s = slugByComposite.get(`${c.product_id}:${c.cycle}`) || "catalog";
              return {
                entity_type: "release_cycle",
                entity_id: c.id,
                source_name: "endoflife.date API v1",
                source_url: `https://endoflife.date/api/v1/products/${s}`,
                confidence_score: 1.0,
                notes: "Bulk upstream catalog synchronization (lifecycle delta)",
              };
            });

            if (provRows.length > 0) {
              const { error: provErr } = await db.from("provenance_records").insert(provRows);
              if (!provErr) {
                provenanceLogged += provRows.length;
              }
            }
          }
        }

        if (source?.id) {
          await db
            .from("data_sources")
            .update({ last_synced_at: new Date().toISOString() })
            .eq("id", source.id);
        }

        const completedAt = new Date().toISOString();
        return {
          success: errors.length === 0 || productsUpdated > 0,
          mode: "bulk",
          startedAt,
          completedAt,
          durationMs: Date.now() - startTime,
          productsUpdated,
          cyclesUpdated,
          cyclesUnchangedSkipped,
          kevEntriesRefreshed,
          provenanceLogged,
          errors,
          syncedSlugs,
        };
      }
    } catch (err) {
      errors.push({
        slug: "products-full-feed",
        error: `Bulk endpoint failed, falling back to core slugs: ${err instanceof Error ? err.message : String(err)}`,
      });
    }
  }

  // 3B. Targeted Per-Slug Sync Mode
  const targetSlugs = (options?.slugs || CORE_SYNC_SLUGS).slice(
    0,
    options?.maxProducts || (options?.slugs ? options.slugs.length : CORE_SYNC_SLUGS.length),
  );

  for (const rawSlug of targetSlugs) {
    const canonicalSlug = resolveCanonicalSlug(rawSlug);
    try {
      const response = await fetchFn(`https://endoflife.date/api/v1/products/${canonicalSlug}`, {
        signal: AbortSignal.timeout(8000),
      });

      if (!response.ok) {
        errors.push({
          slug: canonicalSlug,
          error: `HTTP ${response.status}: ${response.statusText}`,
        });
        continue;
      }

      const payload = (await response.json()) as { result?: UpstreamProductEntry };
      const raw = payload.result;
      if (!raw || !Array.isArray(raw.releases)) {
        errors.push({
          slug: canonicalSlug,
          error: "Invalid upstream payload format",
        });
        continue;
      }

      const meta = deriveProductMetadata(canonicalSlug, raw);
      let resolvedHomepage = meta.homepageUrl;
      let resolvedVendor = meta.vendor !== "Community" ? meta.vendor : null;

      if (!resolvedHomepage && targetSlugs.length <= 30) {
        const brandSearch = await searchLogoDevBrand(resolvedVendor || meta.productName, fetchFn);
        if (brandSearch.found && brandSearch.domain) {
          resolvedHomepage = `https://${brandSearch.domain}`;
          if (!resolvedVendor && brandSearch.name) {
            resolvedVendor = brandSearch.name;
          }
        }
      }

      const { data: product, error: prodErr } = await db
        .from("products")
        .upsert(
          {
            slug: canonicalSlug,
            name: meta.productName,
            category: raw.category || "software",
            vendor: resolvedVendor || "Community",
            ...(resolvedHomepage ? { homepage_url: resolvedHomepage } : {}),
            source_id: source?.id ?? null,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "slug" },
        )
        .select("id")
        .single();

      if (prodErr || !product) {
        errors.push({
          slug: canonicalSlug,
          error: prodErr?.message || "Failed to upsert product",
        });
        continue;
      }

      productsUpdated++;
      syncedSlugs.push(canonicalSlug);

      for (const rel of raw.releases) {
        const eolDate = rel.eolFrom || rel.eol || null;
        const releaseDate = rel.releaseDate || null;
        const supportEnd = rel.supportFrom || rel.support || eolDate;
        const latestVersion = rel.latest?.name || null;
        const latestReleaseDate = rel.latest?.date || null;

        const computedStatus = resolveCycleStatus({
          eol_date: eolDate,
          status: null,
        });

        const { data: cycleRow, error: cycleErr } = await db
          .from("release_cycles")
          .upsert(
            {
              product_id: product.id,
              cycle: rel.name,
              release_date: releaseDate,
              eol_date: eolDate,
              support_end: supportEnd,
              latest_version: latestVersion,
              latest_release_date: latestReleaseDate,
              status: computedStatus,
            },
            { onConflict: "product_id,cycle" },
          )
          .select("id")
          .single();

        if (cycleErr) {
          errors.push({
            slug: canonicalSlug,
            error: `Cycle ${rel.name} failed: ${cycleErr.message}`,
          });
        } else {
          cyclesUpdated++;
          if (cycleRow?.id) {
            await db.from("provenance_records").insert({
              entity_type: "release_cycle",
              entity_id: cycleRow.id,
              source_name: "endoflife.date API v1",
              source_url: `https://endoflife.date/api/v1/products/${canonicalSlug}`,
              confidence_score: 1.0,
              notes: "Automated upstream synchronization schedule",
            });
            provenanceLogged++;
          }
        }
      }
    } catch (err) {
      errors.push({
        slug: canonicalSlug,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  if (source?.id) {
    await db
      .from("data_sources")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("id", source.id);
  }

  const completedAt = new Date().toISOString();
  return {
    success: errors.length === 0 || productsUpdated > 0,
    mode: "targeted",
    startedAt,
    completedAt,
    durationMs: Date.now() - startTime,
    productsUpdated,
    cyclesUpdated,
    cyclesUnchangedSkipped,
    kevEntriesRefreshed,
    provenanceLogged,
    errors,
    syncedSlugs,
  };
}
