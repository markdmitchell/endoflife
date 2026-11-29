import { useMemo } from "react";
import { ArrowRight, Calendar, Flame, Layers, Server, ShieldAlert, TrendingUp } from "lucide-react";
import { BrandLogo } from "@/components/brand-logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ActionRecords } from "@/lib/action-tracking";
import { calculateFleetRiskGrade, type RiskGrade } from "@/lib/audit-pdf";
import { applyFleetTargetOverrides, type FleetInventory } from "@/lib/fleets";
import type { FleetComplianceSnapshotRow } from "@/lib/governance.functions";

export interface PortfolioRollupMetrics {
  activeFleets: FleetInventory[];
  totalWorkloads: number;
  criticalEol: number;
  cisaKevCount: number;
  overallGrade: RiskGrade;
  overallComplianceScore: number;
  estimatedAnnualBridgeUsd: number;
  bottlenecks: Array<{
    platform: string;
    version: string;
    workloadCount: number;
    fleetCount: number;
    hasKev: boolean;
    targetUpgrade: string;
  }>;
  quarters: Array<{
    label: string;
    count: number;
    examples: string[];
  }>;
}

export function computePortfolioRollup(
  fleets: FleetInventory[],
  actionRecords: ActionRecords = {},
): PortfolioRollupMetrics {
  const customFleets = fleets.filter((f) => !f.isSample);
  const activeFleets = customFleets.length > 0 ? customFleets : fleets;

  const allEnvironments = activeFleets.flatMap((f) =>
    applyFleetTargetOverrides(f.environments).map((env) => ({
      ...env,
      _fleetId: f.id,
      _fleetName: f.name,
    })),
  );

  const summary = calculateFleetRiskGrade(allEnvironments, actionRecords);

  // Estimate indicative commercial ESU/ELS bridge exposure for un-remediated EOL workloads
  let estimatedAnnualBridgeUsd = 0;
  for (const env of allEnvironments) {
    if (env.risk_level !== "CRITICAL (EOL)" || env.riskAccepted) continue;
    const p = env.platform.toLowerCase();
    if (
      p.includes("windows") ||
      p.includes("rhel") ||
      p.includes("red hat") ||
      p.includes("oracle")
    ) {
      estimatedAnnualBridgeUsd += 4200;
    } else if (p.includes("ubuntu") || p.includes("debian") || p.includes("centos")) {
      estimatedAnnualBridgeUsd += 1500;
    } else {
      estimatedAnnualBridgeUsd += 900;
    }
  }

  // Group top bottleneck EOL / High-risk runtimes across fleets
  const bottleneckMap = new Map<
    string,
    {
      platform: string;
      version: string;
      workloadCount: number;
      fleetIds: Set<string>;
      hasKev: boolean;
      targetUpgrade: string;
    }
  >();

  for (const env of allEnvironments) {
    if (env.risk_level === "LOW" || env.riskAccepted) continue;
    const key = `${env.platform.toLowerCase()}:${env.version}`;
    const existing = bottleneckMap.get(key);
    if (existing) {
      existing.workloadCount++;
      existing.fleetIds.add(env._fleetId);
      if (env.threatIntel?.hasCisaKev) existing.hasKev = true;
    } else {
      bottleneckMap.set(key, {
        platform: env.platform,
        version: env.version,
        workloadCount: 1,
        fleetIds: new Set([env._fleetId]),
        hasKev: Boolean(env.threatIntel?.hasCisaKev),
        targetUpgrade: env.target_upgrade_path,
      });
    }
  }

  const bottlenecks = Array.from(bottleneckMap.values())
    .map((b) => ({
      platform: b.platform,
      version: b.version,
      workloadCount: b.workloadCount,
      fleetCount: b.fleetIds.size,
      hasKev: b.hasKev,
      targetUpgrade: b.targetUpgrade,
    }))
    .sort((a, b) => b.workloadCount - a.workloadCount || Number(b.hasKev) - Number(a.hasKev))
    .slice(0, 8);

  // Group upcoming cutoffs into Overdue + next 4 calendar quarters
  const now = new Date();
  const baseYear = now.getUTCFullYear();
  const baseQuarter = Math.floor(now.getUTCMonth() / 3); // 0..3

  const quarterBuckets: Array<{
    label: string;
    startMs: number;
    endMs: number;
    count: number;
    examples: string[];
  }> = [];

  for (let i = 0; i < 4; i++) {
    const absQ = baseQuarter + i;
    const yr = baseYear + Math.floor(absQ / 4);
    const qIndex = absQ % 4;
    const startMs = Date.UTC(yr, qIndex * 3, 1);
    const endMs = Date.UTC(yr, (qIndex + 1) * 3, 1) - 1;
    quarterBuckets.push({
      label: `Q${qIndex + 1} ${yr}`,
      startMs,
      endMs,
      count: 0,
      examples: [],
    });
  }

  const overdueExamples: string[] = [];
  let overdueCount = 0;

  for (const env of allEnvironments) {
    if (!env.eol_date || env.riskAccepted) continue;
    const m = env.eol_date.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) continue;
    const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (env.days_to_eol < 0) {
      overdueCount++;
      const tag = `${env.platform} ${env.version}`;
      if (!overdueExamples.includes(tag) && overdueExamples.length < 3) {
        overdueExamples.push(tag);
      }
      continue;
    }
    for (const bucket of quarterBuckets) {
      if (ms >= bucket.startMs && ms <= bucket.endMs) {
        bucket.count++;
        const tag = `${env.platform} ${env.version}`;
        if (!bucket.examples.includes(tag) && bucket.examples.length < 3) {
          bucket.examples.push(tag);
        }
        break;
      }
    }
  }

  const quarters = [
    { label: "Overdue (Past EOL)", count: overdueCount, examples: overdueExamples },
    ...quarterBuckets.map((b) => ({
      label: b.label,
      count: b.count,
      examples: b.examples,
    })),
  ];

  return {
    activeFleets,
    totalWorkloads: allEnvironments.length,
    criticalEol: summary.criticalEol,
    cisaKevCount: summary.cisaKevCount,
    overallGrade: summary.grade,
    overallComplianceScore: summary.complianceScore,
    estimatedAnnualBridgeUsd,
    bottlenecks,
    quarters,
  };
}

export function PortfolioOverview({
  fleets,
  actionRecords,
  snapshots,
  onSelectFleet,
}: {
  fleets: FleetInventory[];
  actionRecords: ActionRecords;
  snapshots: FleetComplianceSnapshotRow[];
  onSelectFleet: (fleetId: string) => void;
}) {
  const rollup = useMemo(
    () => computePortfolioRollup(fleets, actionRecords),
    [fleets, actionRecords],
  );

  const gradeBadgeStyle: Record<RiskGrade, string> = {
    A: "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
    B: "border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-800 dark:bg-blue-950 dark:text-blue-300",
    C: "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-300",
    D: "border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-300",
    F: "border-rose-400 bg-rose-100 text-rose-900 dark:border-rose-700 dark:bg-rose-950 dark:text-rose-200",
  };

  return (
    <div className="space-y-6">
      {/* Executive Portfolio KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Portfolio Health Grade</span>
            <Layers className="size-4 text-primary" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-3">
            <span
              className={`inline-flex items-center justify-center rounded-lg border px-3 py-1 font-display text-2xl font-bold ${gradeBadgeStyle[rollup.overallGrade]}`}
            >
              {rollup.overallGrade}
            </span>
            <div>
              <div className="text-xl font-bold text-foreground">
                {rollup.overallComplianceScore}%
              </div>
              <div className="text-[11px] text-muted-foreground">Effective Currency</div>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Scoped Portfolio</span>
            <Server className="size-4 text-blue-600" />
          </div>
          <div className="mt-2.5 font-display text-2xl font-bold text-foreground">
            {rollup.totalWorkloads}{" "}
            <span className="text-sm font-normal text-muted-foreground">workloads</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Across {rollup.activeFleets.length}{" "}
            {rollup.activeFleets.length === 1 ? "fleet" : "enterprise fleets"}
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Unmitigated EOL &amp; KEV</span>
            <Flame className="size-4 text-rose-600" />
          </div>
          <div className="mt-2.5 font-display text-2xl font-bold text-rose-600 dark:text-rose-400">
            {rollup.criticalEol}{" "}
            <span className="text-sm font-normal text-muted-foreground">critical EOL</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {rollup.cisaKevCount} with active CISA KEV exploits
          </p>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            <span>Est. ESU / ELS Bridge Exposure</span>
            <ShieldAlert className="size-4 text-amber-600" />
          </div>
          <div className="mt-2.5 font-display text-2xl font-bold text-foreground">
            ${rollup.estimatedAnnualBridgeUsd.toLocaleString()}
            <span className="text-xs font-normal text-muted-foreground"> / yr</span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Avoidable commercial extended support spend
          </p>
        </div>
      </div>

      {/* Per-Fleet Comparison Table */}
      <div className="rounded-xl border border-border bg-card shadow-2xs overflow-hidden">
        <div className="border-b border-border px-5 py-3.5 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Enterprise Fleet Compliance Breakdown
            </h3>
            <p className="text-xs text-muted-foreground">
              Side-by-side posture across business units and deployment environments
            </p>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-muted/50 text-xs font-semibold text-muted-foreground border-b border-border">
              <tr>
                <th className="px-4 py-3">Fleet / Business Unit</th>
                <th className="px-4 py-3">Grade</th>
                <th className="px-4 py-3">Compliance</th>
                <th className="px-4 py-3">Workloads</th>
                <th className="px-4 py-3">Critical EOL</th>
                <th className="px-4 py-3">CISA KEVs</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rollup.activeFleets.map((fleet) => {
                const envs = applyFleetTargetOverrides(fleet.environments);
                const fGrade = calculateFleetRiskGrade(envs, actionRecords);
                return (
                  <tr key={fleet.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-foreground">{fleet.name}</div>
                      {fleet.description && (
                        <div className="text-xs text-muted-foreground line-clamp-1">
                          {fleet.description}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center rounded border px-2 py-0.5 font-mono text-xs font-bold ${gradeBadgeStyle[fGrade.grade]}`}
                      >
                        Grade {fGrade.grade}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">
                      {fGrade.complianceScore}%
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">{fGrade.totalAssets}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span className={fGrade.criticalEol > 0 ? "font-bold text-rose-600" : ""}>
                        {fGrade.criticalEol}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs">
                      <span className={fGrade.cisaKevCount > 0 ? "font-bold text-rose-600" : ""}>
                        {fGrade.cisaKevCount}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() => onSelectFleet(fleet.id)}
                      >
                        Inspect Fleet <ArrowRight className="size-3" />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Two-Column Executive View: Top Bottleneck Runtimes + Quarterly Renewal Horizon */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Top Bottleneck Runtimes */}
        <div className="rounded-xl border border-border bg-card p-5 shadow-2xs space-y-3">
          <div>
            <h3 className="text-sm font-bold text-foreground">
              Top Cross-Fleet EOL Bottlenecks (80/20 Leverage)
            </h3>
            <p className="text-xs text-muted-foreground">
              Standardizing these runtimes eliminates the largest share of portfolio risk
            </p>
          </div>
          {rollup.bottlenecks.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted-foreground">
              Zero EOL or high-risk bottlenecks across scoped fleets.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {rollup.bottlenecks.map((b) => (
                <div
                  key={`${b.platform}:${b.version}`}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BrandLogo
                      name={b.platform}
                      size={24}
                      className="size-6 rounded border border-border/70 bg-background p-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-foreground">{b.platform}</span>
                        <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
                          {b.version}
                        </code>
                        {b.hasKev && (
                          <Badge variant="destructive" className="h-4 px-1.5 text-[9px]">
                            KEV
                          </Badge>
                        )}
                      </div>
                      <p className="text-[11px] text-muted-foreground truncate">
                        Target: {b.targetUpgrade}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-semibold text-foreground">
                      {b.workloadCount} {b.workloadCount === 1 ? "workload" : "workloads"}
                    </div>
                    <div className="text-[10px] text-muted-foreground">
                      in {b.fleetCount} {b.fleetCount === 1 ? "fleet" : "fleets"}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quarterly Horizon & Burn-Down History */}
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-5 shadow-2xs space-y-3">
            <div className="flex items-center gap-2">
              <Calendar className="size-4 text-primary" />
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  Quarterly Migration &amp; Renewal Horizon
                </h3>
                <p className="text-xs text-muted-foreground">
                  Upcoming EOL cutoffs grouped by calendar quarter for capacity planning
                </p>
              </div>
            </div>
            <div className="space-y-2">
              {rollup.quarters.map((q, idx) => (
                <div
                  key={q.label}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-muted/20 px-3 py-2 text-xs"
                >
                  <div>
                    <span
                      className={`font-semibold ${idx === 0 && q.count > 0 ? "text-rose-600 dark:text-rose-400" : "text-foreground"}`}
                    >
                      {q.label}
                    </span>
                    {q.examples.length > 0 && (
                      <p className="text-[11px] text-muted-foreground">{q.examples.join(", ")}</p>
                    )}
                  </div>
                  <Badge
                    variant="outline"
                    className={
                      idx === 0 && q.count > 0
                        ? "border-rose-300 bg-rose-50 text-rose-700 dark:bg-rose-950 dark:text-rose-300 font-mono"
                        : "font-mono"
                    }
                  >
                    {q.count}
                  </Badge>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-5 shadow-2xs space-y-2.5">
            <div className="flex items-center gap-2">
              <TrendingUp className="size-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-foreground">Compliance Burn-Down History</h3>
            </div>
            {snapshots.length === 0 ? (
              <p className="text-xs text-muted-foreground leading-relaxed">
                Save or sync an account fleet to begin recording daily compliance grade and EOL
                burn-down snapshots for quarterly board reporting.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {snapshots.slice(-6).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between text-xs border-b border-border/50 pb-1 last:border-0"
                  >
                    <span className="font-mono text-muted-foreground">
                      {s.snapshot_date} ·{" "}
                      <strong className="text-foreground">{s.fleet_name}</strong>
                    </span>
                    <span className="font-mono font-semibold">
                      Grade {s.grade} ({s.compliance_score}% · {s.critical_eol} EOL)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
