import { canonicalLink, getCanonicalUrl } from "@/lib/seo";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Search,
  ShieldCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  daysUntilDateUtc,
  formatCategoryName,
  formatDate,
  getCachedCatalogStats,
  getCatalog,
  getCatalogStats,
  getHomeHighlights,
  type LifecycleStatus,
} from "@/lib/catalog";
import { getThreatIntel } from "@/lib/threat-intel";
import { PageHeader, StatusBadge } from "@/components/app-shell";
import { BrandLogo } from "@/components/brand-logo";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  loader: async () => {
    try {
      return await getHomeHighlights();
    } catch {
      return null;
    }
  },
  head: () => ({
    meta: [
      { title: "endoflife.tech - Software End-of-Life & Support Lifecycle Tracker" },
      {
        name: "description",
        content:
          "Track software release cycles, active support windows, upcoming end-of-support deadlines, and verified end-of-life dates.",
      },
      {
        property: "og:title",
        content: "endoflife.tech - Software End-of-Life & Support Lifecycle Tracker",
      },
      {
        property: "og:description",
        content:
          "Track software release cycles, active support windows, upcoming end-of-support deadlines, and verified end-of-life dates.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: getCanonicalUrl("/") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [canonicalLink("/")],
  }),
  component: CatalogPage,
});

const PAGE_SIZE = 50;

const QUICK_SEARCH_CHIPS = [
  { label: "Python", query: "python" },
  { label: "Node.js", query: "nodejs" },
  { label: "Ubuntu", query: "ubuntu" },
  { label: "PostgreSQL", query: "postgresql" },
  { label: "Kubernetes", query: "kubernetes" },
  { label: ".NET", query: "dotnet" },
  { label: "Windows Server", query: "windows-server" },
  { label: "RHEL", query: "rhel" },
  { label: "PHP", query: "php" },
  { label: "Go", query: "go" },
] as const;

const FEATURED_SLUGS = [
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

function CatalogPage() {
  const ssrHighlights = Route.useLoaderData();
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [browseAll, setBrowseAll] = useState(false);
  const [includeUnindexed, setIncludeUnindexed] = useState(false);
  const [page, setPage] = useState(1);
  const [idlePrefetchReady, setIdlePrefetchReady] = useState(false);

  const isFiltering =
    browseAll || query.trim().length > 0 || category !== "all" || status !== "all";

  // Defer full catalog download until user interacts or browser is idle after initial SSR paint
  useEffect(() => {
    const timer = window.setTimeout(() => setIdlePrefetchReady(true), 1200);
    return () => window.clearTimeout(timer);
  }, []);

  const {
    data = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["catalog"],
    queryFn: getCatalog,
    enabled: isFiltering || idlePrefetchReady,
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60 * 24,
  });
  const { data: stats } = useQuery({
    queryKey: ["catalog-stats"],
    queryFn: getCatalogStats,
    initialData: () => ssrHighlights?.stats ?? getCachedCatalogStats(),
    staleTime: 1000 * 60 * 30,
    gcTime: 1000 * 60 * 60 * 24,
  });

  // Press `/` anywhere outside inputs to jump straight to search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const { trackedProducts, unindexedCount } = useMemo(() => {
    let stubs = 0;
    const tracked = data.filter((p) => {
      const hasCycles = Array.isArray(p.release_cycles) && p.release_cycles.length > 0;
      if (!hasCycles) stubs++;
      return hasCycles;
    });
    return { trackedProducts: tracked, unindexedCount: stubs };
  }, [data]);

  const categories = useMemo(
    () =>
      [...new Set(trackedProducts.map((p) => p.category))].sort((a, b) =>
        formatCategoryName(a).localeCompare(formatCategoryName(b)),
      ),
    [trackedProducts],
  );

  // Upcoming EOL deadlines within the next 180 days across tracked products (seeded by SSR loader)
  const upcomingEolDeadlines = useMemo(() => {
    if (trackedProducts.length === 0 && ssrHighlights?.upcomingDeadlines?.length) {
      return ssrHighlights.upcomingDeadlines;
    }
    const items: Array<{
      productId: number;
      name: string;
      slug: string;
      vendor: string;
      homepageUrl: string | null | undefined;
      cycle: string;
      eolDate: string;
      daysLeft: number;
    }> = [];

    for (const p of trackedProducts) {
      for (const c of p.release_cycles) {
        if (!c.eol_date) continue;
        const days = daysUntilDateUtc(c.eol_date);
        if (days !== null && days >= 0 && days <= 180) {
          items.push({
            productId: p.id,
            name: p.name,
            slug: p.slug,
            vendor: p.vendor ?? "Open Source",
            homepageUrl: p.homepage_url,
            cycle: c.cycle,
            eolDate: c.eol_date,
            daysLeft: days,
          });
        }
      }
    }

    return items.sort((a, b) => a.daysLeft - b.daysLeft).slice(0, 9);
  }, [trackedProducts, ssrHighlights]);

  // Featured popular runtimes for immediate 1-click access (seeded by SSR loader)
  const featuredProducts = useMemo(() => {
    if (trackedProducts.length === 0) {
      return ssrHighlights?.featuredProducts ?? [];
    }
    const bySlug = new Map(trackedProducts.map((p) => [p.slug, p]));
    const picked: typeof trackedProducts = [];
    for (const s of FEATURED_SLUGS) {
      const found = bySlug.get(s);
      if (found) picked.push(found);
    }
    if (picked.length < 12) {
      for (const p of trackedProducts) {
        if (picked.length >= 12) break;
        if (!picked.some((x) => x.id === p.id)) picked.push(p);
      }
    }
    return picked;
  }, [trackedProducts, ssrHighlights?.featuredProducts]);

  const filtered = useMemo(() => {
    if (!isFiltering) return [];
    const sourcePool = includeUnindexed ? data : trackedProducts;
    const q = query.trim().toLowerCase();

    const matches = sourcePool.filter((p) => {
      if (category !== "all" && p.category !== category) return false;

      if (q) {
        const text =
          `${p.name} ${p.vendor} ${p.category} ${formatCategoryName(p.category)} ${p.slug}`.toLowerCase();
        if (!text.includes(q)) return false;
      }

      const cycles = Array.isArray(p.release_cycles) ? p.release_cycles : [];
      if (status === "cisa_kev") {
        return cycles.some(
          (c) => c.status === "end_of_life" && getThreatIntel(p.name, c.cycle, true).hasCisaKev,
        );
      }
      if (status !== "all") {
        return cycles.some((c) => c.status === status);
      }
      return true;
    });

    // Rank exact slug/prefix matches first when searching
    if (q) {
      matches.sort((a, b) => {
        const aExact =
          a.slug === q || a.name.toLowerCase() === q ? 0 : a.slug.startsWith(q) ? 1 : 2;
        const bExact =
          b.slug === q || b.name.toLowerCase() === q ? 0 : b.slug.startsWith(q) ? 1 : 2;
        if (aExact !== bExact) return aExact - bExact;
        return a.name.localeCompare(b.name);
      });
    }

    return matches;
  }, [data, trackedProducts, includeUnindexed, isFiltering, query, category, status]);

  // Reset pagination whenever filters change
  useEffect(() => {
    setPage(1);
  }, [query, category, status, includeUnindexed, browseAll]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedResults = useMemo(
    () => filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [filtered, safePage],
  );

  const fallbackStats = getCachedCatalogStats();
  const activeProductCount =
    trackedProducts.length > 0 ? trackedProducts.length : fallbackStats.products;
  const cycleCount = stats?.cycles ?? fallbackStats.cycles;
  const provenanceCount = stats?.provenance ?? fallbackStats.provenance;

  const handleShowAll = () => {
    setQuery("");
    setCategory("all");
    setStatus("all");
    setBrowseAll(true);
  };

  const handleReset = () => {
    setQuery("");
    setCategory("all");
    setStatus("all");
    setBrowseAll(false);
    setPage(1);
  };

  return (
    <div>
      <PageHeader
        eyebrow="Lifecycle catalog"
        title="Know what reaches end of life next."
        description="Instant lifecycle lookup, upcoming end-of-support countdowns, and verified release schedules across enterprise software, runtimes, and operating systems."
        action={
          <Button asChild>
            <Link to="/risk">
              Audit Fleet Risk <ArrowRight className="ml-1.5 size-4" />
            </Link>
          </Button>
        }
      />

      {/* Top 3 Metric Cards */}
      <section className="grid gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-3 shadow-xs">
        <button
          type="button"
          onClick={handleShowAll}
          className="group bg-card p-5 text-left transition-all hover:bg-muted/50 cursor-pointer"
          title="Browse all products with verified release cycles"
        >
          <Boxes className="mb-4 size-4 text-muted-foreground group-hover:text-primary transition-colors" />
          <div className="font-display text-3xl font-semibold text-foreground">
            {activeProductCount.toLocaleString()}
          </div>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            Actively Tracked Products{" "}
            <span className="text-primary font-semibold group-hover:underline">· Browse all →</span>
          </p>
        </button>

        <div className="bg-card p-5">
          <CalendarClock className="mb-4 size-4 text-muted-foreground" />
          <div className="font-display text-3xl font-semibold text-foreground">
            {cycleCount.toLocaleString()}
          </div>
          <p className="mt-1 text-xs font-medium text-muted-foreground">Release Cycles Tracked</p>
        </div>

        <div className="bg-card p-5">
          <ShieldCheck className="mb-4 size-4 text-muted-foreground" />
          <div className="font-display text-3xl font-semibold text-foreground">
            {provenanceCount.toLocaleString()}
          </div>
          <p className="mt-1 text-xs font-medium text-muted-foreground">
            Verified Provenance Records
          </p>
        </div>
      </section>

      {/* Instant Live Search & Filter Card */}
      <section className="my-6 rounded-xl border border-border bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input
              ref={searchInputRef}
              className="h-10 pl-10 pr-16"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type to search products, vendors, or stacks (e.g. Python, Cisco, Ubuntu, PostgreSQL)…"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Clear search"
              >
                <X className="size-4" />
              </button>
            ) : (
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 hidden sm:inline-flex h-5 items-center rounded border border-border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground">
                /
              </kbd>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={category} onValueChange={setCategory}>
              <SelectTrigger className="h-10 w-full sm:w-[180px]">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All categories</SelectItem>
                {categories.map((x) => (
                  <SelectItem key={x} value={x}>
                    {formatCategoryName(x)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="h-10 w-full sm:w-[185px]">
                <SelectValue placeholder="Lifecycle Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All lifecycle states</SelectItem>
                <SelectItem value="supported">Supported</SelectItem>
                <SelectItem value="approaching_eol">Approaching EOL (&lt; 1 yr)</SelectItem>
                <SelectItem value="end_of_life">Has EOL branches</SelectItem>
                <SelectItem value="cisa_kev">🚨 Known KEV on EOL</SelectItem>
              </SelectContent>
            </Select>

            {isFiltering && (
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

        {/* 1-Click Popular Stack Chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[11px] font-medium text-muted-foreground mr-1">Quick lookup:</span>
          {QUICK_SEARCH_CHIPS.map((chip) => {
            const active = query.trim().toLowerCase() === chip.query;
            return (
              <button
                key={chip.query}
                type="button"
                onClick={() => setQuery(active ? "" : chip.query)}
                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </section>

      {error && (
        <div className="my-6 rounded-md border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
          The catalog could not be loaded. Please refresh or check your connection.
        </div>
      )}

      {/* Default Landing Dashboard: Upcoming EOL Radar + Popular Platforms */}
      {!isFiltering ? (
        <div className="space-y-8">
          {/* Reaching EOL Soon Radar */}
          <section>
            <div className="mb-3.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="size-4 text-amber-600 dark:text-amber-400" />
                <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                  Reaching End of Life Soon (Next 180 Days)
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setStatus("approaching_eol")}
                className="text-xs font-medium text-primary hover:underline cursor-pointer"
              >
                View all approaching EOL →
              </button>
            </div>

            {isLoading && upcomingEolDeadlines.length === 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-20 rounded-xl border border-border bg-card/60 animate-pulse"
                  />
                ))}
              </div>
            ) : upcomingEolDeadlines.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {upcomingEolDeadlines.map((item) => {
                  const urgent = item.daysLeft <= 45;
                  return (
                    <Link
                      key={`${item.productId}-${item.cycle}`}
                      to="/product/$slug"
                      params={{ slug: item.slug }}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3.5 shadow-2xs transition-all hover:border-primary/40 hover:bg-muted/30"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <BrandLogo
                          name={item.name}
                          slug={item.slug}
                          homepageUrl={item.homepageUrl ?? null}
                          vendor={item.vendor}
                          size={32}
                          className="size-8 shrink-0 rounded-md border border-border/70 bg-background p-0.5"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-semibold text-sm text-foreground truncate group-hover:text-primary">
                              {item.name}
                            </span>
                            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-semibold text-foreground shrink-0">
                              {item.cycle}
                            </code>
                          </div>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            EOL {formatDate(item.eolDate)}
                          </p>
                        </div>
                      </div>
                      <Badge
                        variant="outline"
                        className={`shrink-0 font-mono text-[11px] ${
                          urgent
                            ? "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300"
                            : "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        }`}
                      >
                        {item.daysLeft === 0 ? "Today" : `${item.daysLeft}d`}
                      </Badge>
                    </Link>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                No tracked cycles expire within the next 180 days.
              </div>
            )}
          </section>

          {/* Core Enterprise Runtimes & OS Grid */}
          <section>
            <div className="mb-3.5 flex items-center justify-between">
              <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                Core Runtimes, Databases &amp; Operating Systems
              </h2>
              <Button variant="outline" size="sm" onClick={handleShowAll} className="h-8 text-xs">
                Browse Full Index ({activeProductCount.toLocaleString()})
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {featuredProducts.map((product) => {
                const cycles = [...product.release_cycles].sort((a, b) =>
                  (b.release_date ?? "").localeCompare(a.release_date ?? ""),
                );
                const latest = cycles[0];
                const activeCount = cycles.filter((c) => c.status !== "end_of_life").length;

                return (
                  <Link
                    key={product.id}
                    to="/product/$slug"
                    params={{ slug: product.slug }}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-2xs transition-all hover:border-primary/40 hover:bg-muted/30"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <BrandLogo
                        name={product.name}
                        slug={product.slug}
                        homepageUrl={product.homepage_url}
                        vendor={product.vendor}
                        size={32}
                        className="size-8 shrink-0 rounded-md border border-border/70 bg-background p-0.5"
                      />
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm text-foreground truncate group-hover:text-primary">
                          {product.name}
                        </h3>
                        <p className="text-xs text-muted-foreground truncate">
                          {product.vendor} · {activeCount} supported{" "}
                          {activeCount === 1 ? "branch" : "branches"}
                        </p>
                      </div>
                    </div>
                    {latest ? (
                      <div className="text-right shrink-0">
                        <span className="block font-mono text-xs font-semibold text-foreground">
                          {latest.cycle}
                        </span>
                        <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-medium">
                          Latest
                        </span>
                      </div>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </section>
        </div>
      ) : (
        /* Filtered / Paginated Results List */
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-foreground">
              {filtered.length.toLocaleString()} {filtered.length === 1 ? "product" : "products"}{" "}
              found
              {filtered.length > PAGE_SIZE && (
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · Showing {(safePage - 1) * PAGE_SIZE + 1}–
                  {Math.min(safePage * PAGE_SIZE, filtered.length)}
                </span>
              )}
            </p>

            {unindexedCount > 0 && (
              <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeUnindexed}
                  onChange={(e) => setIncludeUnindexed(e.target.checked)}
                  className="rounded border-border"
                />
                Include {unindexedCount.toLocaleString()} archived/unindexed stubs
              </label>
            )}
          </div>

          {isLoading ? (
            <div className="py-20 text-center text-sm text-muted-foreground">
              Loading product lifecycle intelligence…
            </div>
          ) : (
            <div className="mt-3 overflow-hidden rounded-xl border border-border bg-card shadow-xs">
              {paginatedResults.map((product, i) => {
                const cycles = Array.isArray(product.release_cycles)
                  ? [...product.release_cycles].sort((a, b) =>
                      (b.release_date ?? "").localeCompare(a.release_date ?? ""),
                    )
                  : [];
                const top = cycles[0];
                const activeBranches = cycles.filter((c) => c.status !== "end_of_life").length;
                // Only surface KEV warning on the catalog row if the latest/current cycle itself is EOL + KEV
                const topIsEol = top?.status === "end_of_life";
                const topHasKev =
                  Boolean(top && topIsEol) &&
                  getThreatIntel(product.name, top!.cycle, true).hasCisaKev;

                return (
                  <Link
                    to="/product/$slug"
                    params={{ slug: product.slug }}
                    key={product.id}
                    className={`group grid gap-4 p-4 sm:p-5 transition-colors hover:bg-muted/50 md:grid-cols-[1.7fr_1fr_1fr_auto] md:items-center ${
                      i ? "border-t border-border" : ""
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <BrandLogo
                        name={product.name}
                        slug={product.slug}
                        homepageUrl={product.homepage_url}
                        vendor={product.vendor}
                        size={28}
                        className="size-7 shrink-0 rounded border border-border/70 bg-background p-0.5 mt-0.5"
                      />
                      <div>
                        <h2 className="font-display text-base font-semibold group-hover:text-primary">
                          {product.name}
                        </h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {product.vendor} · {formatCategoryName(product.category)}
                          {cycles.length > 0 ? ` · ${cycles.length} cycles` : ""}
                        </p>
                        {(topHasKev || (cycles.length > 0 && activeBranches === 0)) && (
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            {topHasKev && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300">
                                <Flame className="size-2.5 text-rose-600" /> Active KEV
                              </span>
                            )}
                            {cycles.length > 0 && activeBranches === 0 && (
                              <span className="inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                <AlertTriangle className="size-2.5" /> All branches EOL
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase text-muted-foreground">
                        Latest cycle
                      </p>
                      <p className="mt-1 text-sm font-medium font-mono">
                        {top?.cycle ?? "Unindexed"}
                      </p>
                    </div>
                    <div>
                      {top ? (
                        <StatusBadge status={top.status as LifecycleStatus} />
                      ) : (
                        <span className="text-xs text-muted-foreground">Archived stub</span>
                      )}
                    </div>
                    <ArrowRight className="hidden size-4 text-muted-foreground transition-transform group-hover:translate-x-1 md:block" />
                  </Link>
                );
              })}

              {!paginatedResults.length && (
                <div className="p-12 text-center">
                  <p className="font-semibold text-foreground">No matching tracked products</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Try a broader search term, clear filters, or toggle archived stubs above.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Pagination Controls */}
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
        </>
      )}
    </div>
  );
}
