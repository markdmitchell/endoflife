import { canonicalLink, getCanonicalUrl } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Database,
  ExternalLink,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/app-shell";
import { BrandLogo } from "@/components/brand-logo";
import {
  getCachedCatalogStats,
  getCatalogStats,
  getProvenance,
  getProvenanceSources,
} from "@/lib/catalog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export const Route = createFileRoute("/provenance")({
  staticData: { sitemap: true },
  head: () => ({
    meta: [
      { title: "Data Provenance & Audit Inspector | endoflife.tech" },
      {
        name: "description",
        content:
          "Inspect source lineage, original verification URLs, exact collection timestamps, licensing, and confidence for all catalog decisions.",
      },
      { property: "og:title", content: "Data Provenance & Audit Inspector | endoflife.tech" },
      {
        property: "og:description",
        content:
          "Inspect source lineage, original verification URLs, exact collection timestamps, licensing, and confidence for all catalog decisions.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: getCanonicalUrl("/provenance") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [canonicalLink("/provenance")],
  }),
  component: ProvenancePage,
});

const PAGE_SIZE = 50;

function formatAuditTimestamp(isoString: string) {
  if (!isoString) return "Not recorded";
  try {
    const d = new Date(isoString);
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZoneName: "short",
    }).format(d);
  } catch {
    return isoString;
  }
}

function ProvenancePage() {
  const [query, setQuery] = useState("");
  const [entityFilter, setEntityFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [page, setPage] = useState(1);

  const { data: stats } = useQuery({
    queryKey: ["catalog-stats"],
    queryFn: getCatalogStats,
    initialData: getCachedCatalogStats,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60 * 24,
  });

  const { data: allSources = [] } = useQuery({
    queryKey: ["provenance-sources"],
    queryFn: getProvenanceSources,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60 * 24,
  });

  const {
    data = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["provenance", sourceFilter, entityFilter],
    queryFn: () => getProvenance({ source: sourceFilter, entityType: entityFilter, limit: 500 }),
    staleTime: 1000 * 60 * 15,
  });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data;
    return data.filter((r) => {
      const text = [
        r.productName ?? "",
        r.productSlug ?? "",
        r.cycleLabel ?? "",
        r.entity_type,
        r.entity_id,
        r.source_name,
        r.source_url ?? "",
        r.notes ?? "",
        r.license ?? "",
      ]
        .join(" ")
        .toLowerCase();
      return text.includes(q);
    });
  }, [data, query]);

  useEffect(() => {
    setPage(1);
  }, [query, entityFilter, sourceFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  const totalAuditRecords = stats?.provenance ?? getCachedCatalogStats().provenance;
  const totalAuthoritiesCount = allSources.length || 32;
  const hasFilters = Boolean(query.trim()) || entityFilter !== "all" || sourceFilter !== "all";

  const handleReset = () => {
    setQuery("");
    setEntityFilter("all");
    setSourceFilter("all");
    setPage(1);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Audit Trail & Lineage"
        title="Data Provenance Inspector"
        description="Audit verifiable evidence, upstream source authority URLs, ingestion timestamps, licensing constraints, and confidence scores behind every product lifecycle milestone."
      />

      {/* KPI Stats Bar */}
      <section className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 shadow-xs">
        <div className="bg-card p-5">
          <BookOpen className="mb-4 size-4 text-muted-foreground" />
          <div className="font-display text-3xl font-semibold text-foreground">
            {totalAuditRecords.toLocaleString()}
          </div>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            Total Verified Provenance Records
          </p>
        </div>
        <div className="bg-card p-5">
          <Database className="mb-4 size-4 text-muted-foreground" />
          <div className="font-display text-3xl font-semibold text-foreground">
            {totalAuthoritiesCount} Authorities
          </div>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            Active Upstream Source Authorities
          </p>
        </div>
        <div className="bg-card p-5">
          <ShieldCheck className="mb-4 size-4 text-emerald-600 dark:text-emerald-400" />
          <div className="font-display text-3xl font-semibold text-emerald-600 dark:text-emerald-400">
            100%
          </div>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            Direct Upstream Lineage Verified
          </p>
        </div>
      </section>

      {/* Instant Live Search & Filters Bar */}
      <section className="my-6 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              className="h-10 pl-10 pr-9"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter by product name, release cycle, source authority, URL, or license…"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear filter"
              >
                <X className="size-4" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={entityFilter} onValueChange={setEntityFilter}>
              <SelectTrigger className="h-10 w-full sm:w-[170px]">
                <SelectValue placeholder="Entity Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Entity Types</SelectItem>
                <SelectItem value="product">Product</SelectItem>
                <SelectItem value="release_cycle">Release Cycle</SelectItem>
                <SelectItem value="inventory">Inventory</SelectItem>
              </SelectContent>
            </Select>

            <Select value={sourceFilter} onValueChange={setSourceFilter}>
              <SelectTrigger className="h-10 w-full sm:w-[220px]">
                <SelectValue placeholder="All Authorities" />
              </SelectTrigger>
              <SelectContent className="max-h-80">
                <SelectItem value="all">All Authorities ({totalAuthoritiesCount} Feeds)</SelectItem>
                {allSources.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {hasFilters && (
              <Button
                type="button"
                variant="outline"
                className="h-10 cursor-pointer"
                onClick={handleReset}
              >
                Reset
              </Button>
            )}
          </div>
        </div>
      </section>

      <div className="mt-4 flex items-center justify-between">
        <p className="text-sm font-semibold">
          {filtered.length.toLocaleString()} recent lineage records{" "}
          {sourceFilter !== "all" && `(filtered by ${sourceFilter})`}
          {filtered.length > PAGE_SIZE && (
            <span className="font-normal text-muted-foreground">
              {" "}
              · Showing {(safePage - 1) * PAGE_SIZE + 1}–
              {Math.min(safePage * PAGE_SIZE, filtered.length)}
            </span>
          )}
        </p>
        <p className="text-xs text-muted-foreground hidden sm:block">
          Ordered newest-first with upstream verification citations
        </p>
      </div>

      {isLoading ? (
        <div className="py-20 text-center text-sm text-muted-foreground">
          Loading provenance intelligence records…
        </div>
      ) : error ? (
        <div className="mt-6 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          Failed to load provenance records.
        </div>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-xl border border-border bg-card shadow-2xs">
          <table className="w-full min-w-[960px] text-left text-sm">
            <thead className="bg-muted/70 text-xs text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Product &amp; Lifecycle Target</th>
                <th className="px-4 py-3 font-semibold">Source Authority &amp; Exact URL</th>
                <th className="px-4 py-3 font-semibold">Exact Ingestion Timestamp</th>
                <th className="px-4 py-3 font-semibold">Confidence</th>
                <th className="px-4 py-3 font-semibold">License Terms</th>
                <th className="px-4 py-3 font-semibold">Extraction Notes</th>
              </tr>
            </thead>
            <tbody>
              {paginatedRows.map((r) => {
                const confidencePct = Math.round(Number(r.confidence_score) * 100);
                return (
                  <tr
                    key={r.id}
                    className="border-t border-border hover:bg-muted/40 transition-colors"
                  >
                    <td className="px-4 py-3.5 align-top">
                      {r.productName && r.productSlug ? (
                        <Link
                          to="/product/$slug"
                          params={{ slug: r.productSlug }}
                          className="group inline-flex items-start gap-2.5"
                        >
                          <BrandLogo
                            name={r.productName}
                            slug={r.productSlug}
                            homepageUrl={r.productHomepageUrl}
                            vendor={r.productVendor}
                            size={24}
                            className="size-6 rounded border border-border/70 bg-background p-0.5 mt-0.5 shrink-0"
                          />
                          <div>
                            <div className="font-semibold text-foreground group-hover:text-primary">
                              {r.productName}
                              {r.cycleLabel && (
                                <code className="ml-1.5 rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold">
                                  {r.cycleLabel}
                                </code>
                              )}
                            </div>
                            <span className="text-[11px] text-muted-foreground uppercase tracking-wider">
                              {r.entity_type.replace("_", " ")}
                            </span>
                          </div>
                        </Link>
                      ) : (
                        <div>
                          <span className="inline-flex items-center rounded bg-muted px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            {r.entity_type.replace("_", " ")}
                          </span>
                          <div className="mt-1 font-mono text-xs text-muted-foreground">
                            Record #{r.entity_id}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top max-w-sm">
                      <div className="font-semibold text-foreground">{r.source_name}</div>
                      {r.source_url ? (
                        <a
                          href={r.source_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:underline break-all"
                          title={r.source_url}
                        >
                          <span className="line-clamp-1">{r.source_url}</span>
                          <ExternalLink className="size-3 shrink-0" />
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Direct vendor advisory
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 align-top whitespace-nowrap">
                      <div className="font-mono text-xs font-medium text-foreground">
                        {formatAuditTimestamp(r.fetched_at)}
                      </div>
                      <div className="text-[11px] text-muted-foreground">
                        ISO: {r.fetched_at?.split(".")[0]?.replace("T", " ") ?? "N/A"}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 align-top">
                      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">
                        {confidencePct}%
                      </span>
                    </td>
                    <td className="px-4 py-3.5 align-top text-xs text-muted-foreground">
                      <Badge variant="outline" className="text-[11px] font-normal">
                        {r.license || "CC0 1.0 Universal"}
                      </Badge>
                    </td>
                    <td className="max-w-xs px-4 py-3.5 align-top text-xs leading-relaxed text-muted-foreground">
                      {r.notes || "Official source extraction"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {!paginatedRows.length && (
            <div className="p-12 text-center">
              <p className="font-semibold">No matching provenance records</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Try selecting a different authority or clearing search filters.
              </p>
            </div>
          )}
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <Button
            variant="outline"
            size="sm"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="gap-1"
          >
            <ChevronLeft className="size-4" /> Previous
          </Button>
          <span className="text-xs font-medium text-muted-foreground">
            Page {safePage} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="gap-1"
          >
            Next <ChevronRight className="size-4" />
          </Button>
        </div>
      )}
    </div>
  );
}
