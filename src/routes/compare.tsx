import { canonicalLink, getCanonicalUrl } from "@/lib/seo";
import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  ArrowLeftRight,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock3,
  Copy,
  Download,
  ExternalLink,
  Flame,
  HelpCircle,
  Info,
  Scale,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Workflow,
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
  type MatrixVersionCycle,
} from "@/data/comparisons";
import { downloadFile } from "@/lib/vex-export";
import { updateFleetAssetTarget } from "@/lib/fleets";
import { BrandLogo } from "@/components/brand-logo";

export const Route = createFileRoute("/compare")({
  staticData: { sitemap: true },
  validateSearch: (search: Record<string, unknown>) => ({
    category: typeof search["category"] === "string" ? search["category"] : "openjdk",
    highlight: typeof search["highlight"] === "string" ? search["highlight"] : undefined,
    fromFleet: typeof search["fromFleet"] === "string" ? search["fromFleet"] : undefined,
    assetEnv: typeof search["assetEnv"] === "string" ? search["assetEnv"] : undefined,
    assetPlatform:
      typeof search["assetPlatform"] === "string" ? search["assetPlatform"] : undefined,
    assetVersion: typeof search["assetVersion"] === "string" ? search["assetVersion"] : undefined,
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

  const inMigrationMode = Boolean(search.assetPlatform || search.assetEnv);

  // Sync selected vendor IDs when category changes
  const handleCategoryChange = (newCatId: string) => {
    const cat = getComparisonCategory(newCatId);
    if (!cat) return;
    setSelectedVendorIds(cat.vendors.map((v) => v.id));
    void navigate({
      to: "/compare",
      search: {
        category: newCatId,
        highlight: undefined,
        fromFleet: search.fromFleet,
        assetEnv: search.assetEnv,
        assetPlatform: search.assetPlatform,
        assetVersion: search.assetVersion,
      },
    });
  };

  const handleSelectMigrationTarget = (vendor: MatrixVendor, cycle: MatrixVersionCycle) => {
    const targetPath = `${vendor.name} (${cycle.version})`;
    updateFleetAssetTarget(
      search.fromFleet || "",
      search.assetEnv || "",
      search.assetPlatform || "",
      search.assetVersion || "",
      targetPath,
    );
    toast.success(`Migration target set to "${targetPath}" and marked as Planned.`, {
      description: `Target updated for ${search.assetPlatform ?? "workload"} in ${search.assetEnv ?? "fleet"}.`,
    });
    void navigate({
      to: "/risk",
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

      {/* Fleet Migration Context Banner */}
      {inMigrationMode && (
        <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 shadow-xs">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-primary/20 p-2 text-primary shrink-0 mt-0.5">
                <Workflow className="size-5" />
              </div>
              <div className="space-y-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-primary">
                    Active Fleet Migration Assessment
                  </span>
                  <Badge
                    variant="outline"
                    className="border-primary/40 bg-card text-[10px] text-primary"
                  >
                    In Progress
                  </Badge>
                </div>
                <h3 className="text-sm font-bold text-foreground">
                  Evaluating LTS migration targets for{" "}
                  <span className="font-mono underline decoration-primary font-bold">
                    {search.assetPlatform || "Asset"} {search.assetVersion || ""}
                  </span>
                </h3>
                <p className="text-xs text-muted-foreground">
                  Workload:{" "}
                  <span className="font-semibold text-foreground">
                    {search.assetEnv || "Production"}
                  </span>
                  {search.fromFleet && (
                    <>
                      {" "}
                      &bull; Fleet:{" "}
                      <span className="font-semibold text-foreground">{search.fromFleet}</span>
                    </>
                  )}
                  . Click <strong>"Select as Target"</strong> on any distribution below to record
                  your target version and mark the workload as Planned.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Button asChild variant="outline" size="sm">
                <Link to="/risk">Cancel &amp; Return to Fleet</Link>
              </Button>
            </div>
          </div>
        </div>
      )}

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
                        <div className="flex items-center gap-2">
                          <BrandLogo
                            name={vendor.name}
                            slug={vendor.id}
                            vendor={vendor.vendor}
                            homepageUrl={vendor.vendorUrl}
                            size={24}
                            className="size-6 shrink-0 rounded border border-border/70 bg-background p-0.5"
                          />
                          <span className="font-bold text-sm text-foreground">{vendor.name}</span>
                        </div>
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
                      {inMigrationMode && vendor.supportedVersions.length > 0 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            handleSelectMigrationTarget(
                              vendor,
                              vendor.supportedVersions[vendor.supportedVersions.length - 1]!,
                            )
                          }
                          className="w-full text-xs mt-2 border-primary/30 bg-primary/5 hover:bg-primary/10 text-primary font-medium h-7"
                        >
                          Select {vendor.name.split(" ")[0]} Target
                        </Button>
                      )}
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
                <div className="flex items-center gap-2.5">
                  <BrandLogo
                    name={vendor.name}
                    slug={vendor.id}
                    vendor={vendor.vendor}
                    homepageUrl={vendor.vendorUrl}
                    size={28}
                    className="size-7 shrink-0 rounded border border-border/70 bg-background p-0.5"
                  />
                  <div>
                    <h4 className="font-bold text-sm text-foreground">{vendor.name}</h4>
                    <span className="text-[11px] text-muted-foreground">{vendor.vendor}</span>
                  </div>
                </div>
                {vendor.badge && (
                  <Badge variant="outline" className="text-[10px]">
                    {vendor.badge}
                  </Badge>
                )}
              </div>

              <div className="space-y-2.5">
                {vendor.supportedVersions.map((cycle) => (
                  <VisualSupportTimeline
                    key={cycle.version}
                    cycle={cycle}
                    vendor={vendor}
                    inMigrationMode={inMigrationMode}
                    onSelectTarget={handleSelectMigrationTarget}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function VisualSupportTimeline({
  cycle,
  vendor,
  inMigrationMode,
  onSelectTarget,
}: {
  cycle: MatrixVersionCycle;
  vendor: MatrixVendor;
  inMigrationMode: boolean;
  onSelectTarget: (vendor: MatrixVendor, cycle: MatrixVersionCycle) => void;
}) {
  const isEol = cycle.lifecycleStatus === "end_of_life";
  const isApproaching = cycle.lifecycleStatus === "approaching_eol";
  const isExtended = cycle.lifecycleStatus === "extended";

  let statusBadgeClass =
    "border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300";
  let statusText = "Active GA";

  if (isEol) {
    statusBadgeClass =
      "border-rose-300 bg-rose-50 text-rose-800 dark:bg-rose-950 dark:text-rose-300";
    statusText = "End of Life";
  } else if (isApproaching) {
    statusBadgeClass =
      "border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300";
    statusText = "Approaching EOL";
  } else if (isExtended) {
    statusBadgeClass =
      "border-purple-300 bg-purple-50 text-purple-800 dark:bg-purple-950 dark:text-purple-300";
    statusText = "Extended (ELS)";
  }

  return (
    <div className="rounded-lg border border-border/70 bg-card/60 p-3 text-xs space-y-2.5 transition-all hover:border-primary/40 hover:bg-card">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm text-foreground">{cycle.version}</span>
          <Badge variant="outline" className={`text-[10px] ${statusBadgeClass}`}>
            {statusText}
          </Badge>
        </div>
        {inMigrationMode ? (
          <Button
            size="sm"
            onClick={() => onSelectTarget(vendor, cycle)}
            className="h-7 text-[11px] font-semibold bg-primary text-primary-foreground hover:bg-primary/90 px-2.5 shadow-xs"
          >
            Select Target <Check className="ml-1 size-3" />
          </Button>
        ) : (
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="h-6 px-2 text-[10px] text-muted-foreground hover:text-foreground"
          >
            <Link to="/risk">
              Fleet <ArrowRight className="ml-1 size-2.5" />
            </Link>
          </Button>
        )}
      </div>

      {/* Segmented Support Timeline Bar */}
      <div className="space-y-1">
        <div className="h-2 w-full rounded-full bg-muted overflow-hidden flex">
          {isEol ? (
            <div className="h-full w-full bg-rose-500" title="End of Life / Unsupported" />
          ) : isExtended ? (
            <>
              <div className="h-full w-[45%] bg-emerald-500/80" title="Standard GA (Concluded)" />
              <div className="h-full w-[15%] bg-amber-500/80" title="Maintenance Transition" />
              <div
                className="h-full w-[40%] bg-purple-600 animate-pulse"
                title="Active Commercial Extended Support (ELS)"
              />
            </>
          ) : isApproaching ? (
            <>
              <div className="h-full w-[60%] bg-emerald-500" title="General Availability" />
              <div className="h-full w-[30%] bg-amber-500" title="Approaching EOL (< 12 Mo)" />
              <div className="h-full w-[10%] bg-rose-400" title="Upcoming Hard EOL" />
            </>
          ) : (
            <>
              <div className="h-full w-[80%] bg-emerald-500" title="Active GA Support" />
              <div
                className="h-full w-[20%] bg-emerald-300 dark:bg-emerald-700"
                title="Maintenance Window"
              />
            </>
          )}
        </div>

        {/* Milestone Labels */}
        <div className="flex items-center justify-between text-[10px] text-muted-foreground pt-0.5">
          <span className="flex items-center gap-1">
            <Clock3 className="size-3 text-muted-foreground" />
            Standard EOL: <strong className="text-foreground">{cycle.eolDate}</strong>
          </span>
          {cycle.extendedUntil ? (
            <span className="flex items-center gap-1 text-purple-700 dark:text-purple-400 font-medium">
              <Shield className="size-3 text-purple-600" />
              ELS: <strong>{cycle.extendedUntil}</strong>
            </span>
          ) : (
            <span>No ELS Bridge</span>
          )}
        </div>
      </div>

      {cycle.notes && (
        <p className="text-[11px] text-muted-foreground italic border-t border-border/40 pt-1.5 leading-snug">
          {cycle.notes}
        </p>
      )}
    </div>
  );
}
