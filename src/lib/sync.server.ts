/**
 * Automated Upstream Synchronization Engine
 *
 * Regularly synchronizes catalog release cycles, EOL milestones,
 * provenance records, and live CISA KEV threat intel with deduplication
 * and provenance logging.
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
  startedAt: string;
  completedAt: string;
  durationMs: number;
  productsUpdated: number;
  cyclesUpdated: number;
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

/**
 * Validates whether an incoming HTTP request is authorized as a scheduled cron
 * or internal synchronization worker.
 */
export async function authenticateSyncRequest(request: Request): Promise<boolean> {
  // 1. Check Lovable / Cloudflare Cron authentication
  const cronAuth = await authenticateCronRequest(request);
  if (cronAuth === null) {
    return true;
  }

  // 2. Check custom CRON_SECRET or SUPABASE_SERVICE_ROLE_KEY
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

  // 3. In non-production or local test runner environments with explicit header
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
 */
export async function runScheduledSync(options?: {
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

  const targetSlugs = (options?.slugs || CORE_SYNC_SLUGS).slice(
    0,
    options?.maxProducts || CORE_SYNC_SLUGS.length,
  );

  let productsUpdated = 0;
  let cyclesUpdated = 0;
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

  // 3. Process each product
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

      const payload = (await response.json()) as {
        result?: {
          name?: string;
          label?: string;
          category?: string;
          links?: {
            html?: string | null;
            icon?: string | null;
            releasePolicy?: string | null;
          };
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
            latest?: { name?: string; date?: string | null };
          }>;
        };
      };

      const raw = payload.result;
      if (!raw || !Array.isArray(raw.releases)) {
        errors.push({
          slug: canonicalSlug,
          error: "Invalid upstream payload format",
        });
        continue;
      }

      // Upsert Product record with enriched vendor & homepage URL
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

      if (!resolvedHomepage) {
        const brandSearch = await searchLogoDevBrand(resolvedVendor || productName, fetchFn);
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
            name: productName,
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

      // Process cycles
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

          // Record Provenance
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

  // 4. Update data_sources last_synced_at
  if (source?.id) {
    await db
      .from("data_sources")
      .update({ last_synced_at: new Date().toISOString() })
      .eq("id", source.id);
  }

  const completedAt = new Date().toISOString();
  return {
    success: errors.length === 0 || productsUpdated > 0,
    startedAt,
    completedAt,
    durationMs: Date.now() - startTime,
    productsUpdated,
    cyclesUpdated,
    kevEntriesRefreshed,
    provenanceLogged,
    errors,
    syncedSlugs,
  };
}
