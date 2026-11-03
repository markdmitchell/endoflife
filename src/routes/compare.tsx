import { canonicalLink, getCanonicalUrl } from "@/lib/seo";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  Flame,
  HelpCircle,
  Info,
  Layers,
  Scale,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  COMPARISON_CATEGORIES,
  getComparisonCategory,
  type MatrixVendor,
} from "@/data/comparisons";
import { downloadFile } from "@/lib/vex-export";

export const Route = createFileRoute("/compare")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>) => ({
    category: typeof search["category"] === "string" ? search["category"] : "openjdk",
    highlight: typeof search["highlight"] === "string" ? search["highlight"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Side-by-Side Vendor Support Matrices & LTS Horizons | endoflife.tech" },
      {
        name: "description",
        content:
          "Directly compare LTS schedules, zero-day patch turnaround SLAs, commercial extended support horizons, and TCK compliance across OpenJDK, Linux distributions, containers, and cloud databases.",
      },
      {
        property: "og:title",
        content: "Side-by-Side Vendor Support Matrices | endoflife.tech",
      },
      {
        property: "og:description",
        content:
          "Directly compare LTS schedules, security patch turnaround SLAs, commercial extended support horizons, and migration friction across competing vendor distributions.",
      },
      { property: "og:type", content: "website" },
      { property: "og:url", content: getCanonicalUrl("/compare") },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [canonicalLink("/compare")],
  }),
  component: ComparePage,
});

function ComparePage() {
  const search = useSearch({ from: "/compare" });
  const navigate = useNavigate();

  const activeCategory = useMemo(() => {
    return getComparisonCategory(search.category) || COMPARISON_CATEGORIES[0]!;
  }, [search.category]);

  const [selectedVendorIds, setSelectedVendorIds] = useState<string[]>(() =>
    activeCategory.vendors.map((v) => v.id),
  );

  // Sync selected vendor IDs when category changes
  const handleCategoryChange = (newCatId: string) => {
    const cat = getComparisonCategory(newCatId);
    if (!cat) return;
    setSelectedVendorIds(cat.vendors.map((v) => v.id));
    void navigate({
      to: "/compare",
      search: { category: newCatId, highlight: undefined },
    });
  };

  const visibleVendors = useMemo(() => {
    const subset = activeCategory.vendors.filter((v) => selectedVendorIds.includes(v.id));
    return subset.length > 0 ? subset : activeCategory.vendors;
  }, [activeCategory, selectedVendorIds]);

  const toggleVendor = (vendorId: string) => {
    setSelectedVendorIds((prev) => {
      if (prev.includes(vendorId)) {
        if (prev.length <= 1) {
          toast.warning("Keep at least one distribution visible.");
          return prev;
        }
        return prev.filter((id) => id !== vendorId);
      }
      return [...prev, vendorId];
    });
  };

  const handleCopyLink = () => {
    if (typeof window === "undefined") return;
    const url = `${window.location.origin}/compare?category=${activeCategory.id}`;
    navigator.clipboard.writeText(url);
    toast.success("Shareable matrix link copied to clipboard.");
  };

  const handleExportMarkdown = () => {
    const lines: string[] = [
      `# ${activeCategory.title} - Side-by-Side Support Matrix`,
      `**Generated From:** endoflife.tech Enterprise Migration Intelligence  `,
      `**Date:** ${new Date().toISOString().split("T")[0]}  `,
      ``,
      `> ${activeCategory.description}`,
      ``,
      `---`,
      ``,
      `## Comparison Overview`,
      ``,
      `| Distribution | Vendor | License | Pricing | Support Horizon | SLA | Best Fit |`,
      `| :--- | :--- | :--- | :--- | :--- | :--- | :--- |`,
    ];

    for (const v of visibleVendors) {
      lines.push(
        `| **${v.name}** | ${v.vendor} | ${v.license} | ${v.pricingModel} | ${v.standardSupportWindow} | ${v.zeroDayPatchSla} | ${v.bestFitUseCase} |`,
      );
    }

    lines.push(``, `---`, ``, `## Detailed Distribution Profiles`, ``);

    for (const v of visibleVendors) {
      lines.push(
        `### ${v.name}`,
        `- **Vendor:** ${v.vendor}`,
        `- **License & Pricing:** ${v.license} (${v.pricingDetail})`,
        `- **Standard Support Window:** ${v.standardSupportWindow}`,
        `- **Extended Horizon:** ${v.extendedSupportHorizon}`,
        `- **Zero-Day Turnaround:** ${v.zeroDayPatchSla}`,
        `- **TCK / Compatibility:** ${v.compatibilityNotes}`,
        `- **Architectures:** ${v.architectures.join(", ")}`,
        `- **Key Strengths:** ${v.keyStrengths.join("; ")}`,
        `- **Key Trade-offs:** ${v.keyTradeoffs.join("; ")}`,
        `- **Best For:** ${v.bestFitUseCase}`,
        `- **Official Portal:** ${v.vendorUrl}`,
        ``,
        `**Release Cycles:**`,
      );
      for (const cycle of v.supportedVersions) {
        lines.push(
          `  - *${cycle.version}*: Status: ${cycle.lifecycleStatus.toUpperCase()} (EOL: ${cycle.eolDate}${cycle.extendedUntil ? `, Extended until: ${cycle.extendedUntil}` : ""})`,
        );
      }
      lines.push(``);
    }

    downloadFile(
      lines.join("\n"),
      `matrix-${activeCategory.id}-${new Date().toISOString().split("T")[0]}.md`,
      "text/markdown",
    );
    toast.success("Comparison matrix exported as Markdown.");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Enterprise Migration Intelligence"
        title="Side-by-Side Vendor Support Matrices"
        description="Directly compare lifecycle windows, LTS schedules, zero-day CVE patch turnaround SLAs, and commercial bridge horizons across competing distributions to make grounded migration decisions."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleCopyLink}>
              <Copy className="mr-1.5 size-4" /> Copy Link
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportMarkdown}>
              <Download className="mr-1.5 size-4" /> Export Matrix (.md)
            </Button>
            <Button asChild size="sm">
              <Link to="/risk">
                <ShieldCheck className="mr-1.5 size-4" /> Ingest Fleet to Compare
              </Link>
            </Button>
          </div>
        }
      />

      {/* Category Navigation Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border/80 pb-3">
        {COMPARISON_CATEGORIES.map((cat) => {
          const isActive = cat.id === activeCategory.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => handleCategoryChange(cat.id)}
              className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                isActive
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "bg-muted/70 text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Scale className="size-3.5" />
              <span>{cat.shortTitle}</span>
              <span
                className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                  isActive
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-card text-muted-foreground"
                }`}
              >
                {cat.vendors.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Migration Decision Context Card */}
      <div className="rounded-xl border border-primary/20 bg-gradient-to-r from-primary/5 via-card to-primary/5 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary shrink-0" />
              <h2 className="text-base font-semibold text-foreground">{activeCategory.title}</h2>
            </div>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {activeCategory.description}
            </p>
          </div>
          <div className="rounded-lg border border-border bg-card/80 p-3 text-xs max-w-md shrink-0">
            <span className="font-semibold text-foreground flex items-center gap-1.5">
              <Info className="size-3.5 text-primary" /> Migration Decision Context
            </span>
            <p className="mt-1 text-muted-foreground text-[11px] leading-relaxed">
              {activeCategory.migrationContext}
            </p>
          </div>
        </div>

        {/* Vendor Toggles */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 pt-3 border-t border-border/60">
          <span className="text-xs font-semibold text-muted-foreground mr-1">
            Visible Distributions:
          </span>
          {activeCategory.vendors.map((vendor) => {
            const isSelected = selectedVendorIds.includes(vendor.id);
            return (
              <button
                key={vendor.id}
                type="button"
                onClick={() => toggleVendor(vendor.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer border ${
                  isSelected
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border bg-muted/40 text-muted-foreground line-through opacity-60"
                }`}
              >
                {isSelected ? <Check className="size-3" /> : <XCircle className="size-3" />}
                {vendor.name.split(" ")[0]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Side-by-Side Comparison Matrix Table */}
      <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-sm">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/40">
              <th className="sticky left-0 z-20 min-w-[180px] sm:min-w-[210px] bg-muted/95 p-3.5 font-semibold text-foreground backdrop-blur">
                Evaluation Criteria
              </th>
              {visibleVendors.map((vendor) => {
                const isHighlighted = search.highlight === vendor.id;
                return (
                  <th
                    key={vendor.id}
                    className={`min-w-[240px] sm:min-w-[270px] p-3.5 align-top transition-colors ${
                      isHighlighted ? "bg-primary/10 ring-2 ring-primary/40" : "bg-card/40"
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-bold text-sm text-foreground">{vendor.name}</span>
                        {vendor.badge && (
                          <Badge
                            variant="outline"
                            className="text-[10px] border-primary/30 bg-primary/5 text-primary shrink-0"
                          >
                            {vendor.badge}
                          </Badge>
                        )}
                      </div>
                      <div className="text-[11px] text-muted-foreground">{vendor.vendor}</div>
                      <p className="text-[11px] text-muted-foreground italic leading-tight">
                        {vendor.tagline}
                      </p>
                      <a
                        href={vendor.vendorUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="inline-flex items-center gap-1 text-[11px] text-primary hover:underline font-medium pt-1"
                      >
                        Official Portal <ExternalLink className="size-2.5" />
                      </a>
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/60">
            {/* Licensing & Cost */}
            <tr className="hover:bg-muted/15 transition-colors">
              <td className="sticky left-0 z-10 bg-card p-3 font-semibold text-foreground border-r border-border/40">
                <div className="flex items-center gap-1.5">
                  <Shield className="size-3.5 text-primary" />
                  <span>License &amp; Pricing Model</span>
                </div>
              </td>
              {visibleVendors.map((v) => (
                <td key={v.id} className="p-3 text-muted-foreground">
                  <div className="space-y-1">
                    <Badge
                      variant="outline"
                      className={
                        v.pricingModel === "Free & Open Source"
                          ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : v.pricingModel === "Free for Commercial Use"
                            ? "border-blue-300 bg-blue-50 text-blue-800 dark:bg-blue-950 dark:text-blue-300"
                            : "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                      }
                    >
                      {v.pricingModel}
                    </Badge>
                    <div className="font-mono text-[11px] text-foreground">{v.license}</div>
                    <p className="text-[11px] leading-relaxed">{v.pricingDetail}</p>
                  </div>
                </td>
              ))}
            </tr>

            {/* Standard Support Window */}
            <tr className="hover:bg-muted/15 transition-colors">
              <td className="sticky left-0 z-10 bg-card p-3 font-semibold text-foreground border-r border-border/40">
                <div className="flex items-center gap-1.5">
                  <Clock3 className="size-3.5 text-blue-600" />
                  <span>Standard Support Window</span>
                </div>
              </td>
              {visibleVendors.map((v) => (
                <td key={v.id} className="p-3 text-foreground leading-relaxed">
                  {v.standardSupportWindow}
                </td>
              ))}
            </tr>

            {/* Extended Horizon (ELS / ESM) */}
            <tr className="hover:bg-muted/15 transition-colors">
              <td className="sticky left-0 z-10 bg-card p-3 font-semibold text-foreground border-r border-border/40">
                <div className="flex items-center gap-1.5">
                  <Flame className="size-3.5 text-rose-600" />
                  <span>Extended Life Cycle (ELS / ESM)</span>
                </div>
              </td>
              {visibleVendors.map((v) => (
                <td key={v.id} className="p-3">
                  <span className="font-medium text-foreground">{v.extendedSupportHorizon}</span>
                </td>
              ))}
            </tr>

            {/* Zero-Day & CVE Patch Turnaround */}
            <tr className="hover:bg-muted/15 transition-colors">
              <td className="sticky left-0 z-10 bg-card p-3 font-semibold text-foreground border-r border-border/40">
                <div className="flex items-center gap-1.5">
                  <ShieldAlert className="size-3.5 text-amber-600" />
                  <span>Zero-Day &amp; Patch SLA</span>
                </div>
              </td>
              {visibleVendors.map((v) => (
                <td key={v.id} className="p-3 text-muted-foreground leading-relaxed">
                  {v.zeroDayPatchSla}
                </td>
              ))}
            </tr>

            {/* Binary Compatibility & TCK */}
            <tr className="hover:bg-muted/15 transition-colors">
              <td className="sticky left-0 z-10 bg-card p-3 font-semibold text-foreground border-r border-border/40">
                <div className="flex items-center gap-1.5">
                  <CheckCircle2 className="size-3.5 text-emerald-600" />
                  <span>Binary &amp; TCK Compatibility</span>
                </div>
              </td>
              {visibleVendors.map((v) => (
                <td key={v.id} className="p-3 text-muted-foreground leading-relaxed">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 font-medium text-foreground">
                      {v.tckCertified ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                          <Check className="size-3" /> TCK / Spec Certified
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Specialized Libc / Runtime</span>
                      )}
                    </div>
                    <p className="text-[11px]">{v.compatibilityNotes}</p>
                  </div>
                </td>
              ))}
            </tr>

            {/* Hardware & OS Platforms */}
            <tr className="hover:bg-muted/15 transition-colors">
              <td className="sticky left-0 z-10 bg-card p-3 font-semibold text-foreground border-r border-border/40">
                <div className="flex items-center gap-1.5">
                  <Server className="size-3.5 text-purple-600" />
                  <span>Supported Architectures</span>
                </div>
              </td>
              {visibleVendors.map((v) => (
                <td key={v.id} className="p-3">
                  <div className="flex flex-wrap gap-1">
                    {v.architectures.map((arch) => (
                      <span
                        key={arch}
                        className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground"
                      >
                        {arch}
                      </span>
                    ))}
                  </div>
                </td>
              ))}
            </tr>

            {/* Key Advantages */}
            <tr className="hover:bg-muted/15 transition-colors">
              <td className="sticky left-0 z-10 bg-card p-3 font-semibold text-foreground border-r border-border/40">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-emerald-600" />
                  <span>Key Strengths</span>
                </div>
              </td>
              {visibleVendors.map((v) => (
                <td key={v.id} className="p-3">
                  <ul className="space-y-1 text-[11px] text-muted-foreground">
                    {v.keyStrengths.map((str, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-emerald-600 font-bold shrink-0">&bull;</span>
                        <span>{str}</span>
                      </li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>

            {/* Key Tradeoffs */}
            <tr className="hover:bg-muted/15 transition-colors">
              <td className="sticky left-0 z-10 bg-card p-3 font-semibold text-foreground border-r border-border/40">
                <div className="flex items-center gap-1.5">
                  <HelpCircle className="size-3.5 text-amber-600" />
                  <span>Trade-offs &amp; Friction</span>
                </div>
              </td>
              {visibleVendors.map((v) => (
                <td key={v.id} className="p-3">
                  <ul className="space-y-1 text-[11px] text-muted-foreground">
                    {v.keyTradeoffs.map((tra, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <span className="text-amber-600 font-bold shrink-0">&bull;</span>
                        <span>{tra}</span>
                      </li>
                    ))}
                  </ul>
                </td>
              ))}
            </tr>

            {/* Recommended Best Fit Verdict */}
            <tr className="bg-muted/20 hover:bg-muted/30 transition-colors">
              <td className="sticky left-0 z-10 bg-muted/95 p-3.5 font-bold text-foreground border-r border-border/40 backdrop-blur">
                <div className="flex items-center gap-1.5">
                  <ArrowLeftRight className="size-3.5 text-primary" />
                  <span>Best-Fit Workload Verdict</span>
                </div>
              </td>
              {visibleVendors.map((v) => (
                <td key={v.id} className="p-3.5">
                  <div className="rounded-lg border border-primary/25 bg-card p-2.5 text-[11px] leading-relaxed text-foreground font-medium">
                    {v.bestFitUseCase}
                  </div>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      {/* Release Cycle Horizons Grid */}
      <div className="space-y-4 pt-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Major Version Lifecycles &amp; Support Horizons
            </h3>
            <p className="text-xs text-muted-foreground">
              Direct release dates, support phase transitions, and extended commercial support
              windows.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleVendors.map((vendor) => (
            <div
              key={vendor.id}
              className="rounded-xl border border-border bg-card p-4 space-y-3 shadow-xs hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between border-b border-border/60 pb-2">
                <div>
                  <h4 className="font-bold text-sm text-foreground">{vendor.name}</h4>
                  <span className="text-[11px] text-muted-foreground">{vendor.vendor}</span>
                </div>
                {vendor.badge && (
                  <Badge variant="outline" className="text-[10px]">
                    {vendor.badge}
                  </Badge>
                )}
              </div>

              <div className="space-y-2">
                {vendor.supportedVersions.map((cycle) => {
                  const badgeVariant: "default" | "secondary" | "destructive" | "outline" =
                    "outline";
                  let badgeText = "Supported";
                  let badgeClass =
                    "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";

                  if (cycle.lifecycleStatus === "end_of_life") {
                    badgeClass =
                      "border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300";
                    badgeText = "End of Life";
                  } else if (cycle.lifecycleStatus === "approaching_eol") {
                    badgeClass =
                      "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
                    badgeText = "Approaching EOL";
                  } else if (cycle.lifecycleStatus === "extended") {
                    badgeClass =
                      "border-purple-300 bg-purple-50 text-purple-800 dark:bg-purple-950 dark:text-purple-300";
                    badgeText = "Extended (ELS)";
                  }

                  return (
                    <div
                      key={cycle.version}
                      className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/30 p-2 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-foreground">{cycle.version}</span>
                        <div className="text-[10px] text-muted-foreground">
                          EOL: {cycle.eolDate}
                          {cycle.extendedUntil ? ` (ELS: ${cycle.extendedUntil})` : ""}
                        </div>
                      </div>
                      <Badge variant={badgeVariant} className={`text-[10px] ${badgeClass}`}>
                        {badgeText}
                      </Badge>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
