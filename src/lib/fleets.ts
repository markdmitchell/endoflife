import type { SupabaseClient } from "@supabase/supabase-js";
import { getThreatIntel } from "@/lib/threat-intel";
import type { SbomParsedEnvironment } from "@/lib/sbom";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";

interface FleetsTableSchema {
  public: {
    Tables: {
      fleets: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          description: string;
          environment_tag: "production" | "staging" | "development" | "core" | "custom";
          source_type: string;
          environments: Json;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          name: string;
          description?: string;
          environment_tag?: string;
          source_type?: string;
          environments?: Json;
          updated_at?: string;
        };
        Update: {
          name?: string;
          description?: string;
          environment_tag?: string;
          source_type?: string;
          environments?: Json;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export function getFleetsTableClient(): SupabaseClient<FleetsTableSchema> {
  return supabase as unknown as SupabaseClient<FleetsTableSchema>;
}

export interface FleetInventory {
  id: string;
  name: string;
  description?: string;
  environmentTag?: "production" | "staging" | "development" | "core" | "custom";
  sourceType: "Sample" | "CycloneDX" | "SPDX" | "CSV" | "Custom";
  isSample: boolean;
  createdAt: string;
  updatedAt: string;
  environments: SbomParsedEnvironment[];
}

export const PRESET_FLEETS: FleetInventory[] = [
  {
    id: "fleet-prod-aws",
    name: "Production AWS Core",
    description:
      "Primary enterprise cloud production cluster running gateway, data, and web services.",
    sourceType: "Sample",
    isSample: true,
    createdAt: "2026-09-01T00:00:00Z",
    updatedAt: "2026-10-15T00:00:00Z",
    environments: [
      {
        id: "env-1",
        platform: "Python",
        version: "3.10",
        deployment_env: "Data Engine Platform (Legacy)",
        eol_date: "2026-10-04",
        lifecycle_phase: "Security Support",
        days_to_eol: 13,
        risk_level: "HIGH",
        target_upgrade_path: "Python 3.12 LTS",
        migration_status: "Migration Planned",
        business_owner: "Data Platform Eng",
        sourceType: "CSV",
        threatIntel: getThreatIntel("Python", "3.10", false),
      },
      {
        id: "env-2",
        platform: "Node.js",
        version: "18",
        deployment_env: "Frontend Gateway Node-A",
        eol_date: "2025-04-30",
        lifecycle_phase: "End of Life",
        days_to_eol: -509,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "Node.js 22 LTS",
        migration_status: "In Progress",
        business_owner: "Edge Web Core",
        sourceType: "CycloneDX",
        threatIntel: getThreatIntel("Node.js", "18", true),
      },
      {
        id: "env-3",
        platform: "Node.js",
        version: "20",
        deployment_env: "E-Commerce Core Checkout",
        eol_date: "2026-04-30",
        lifecycle_phase: "End of Life",
        days_to_eol: -144,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "Node.js 22 LTS",
        migration_status: "Migration Planned",
        business_owner: "Checkout Payments",
        sourceType: "Trivy",
        threatIntel: getThreatIntel("Node.js", "20", true),
      },
      {
        id: "env-4",
        platform: "PHP",
        version: "8.1",
        deployment_env: "Corporate Public Website (WP)",
        eol_date: "2025-12-31",
        lifecycle_phase: "End of Life",
        days_to_eol: -264,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "PHP 8.3 LTS",
        migration_status: "In Progress",
        business_owner: "Digital Marketing Tech",
        sourceType: "CSV",
        threatIntel: getThreatIntel("PHP", "8.1", true),
      },
      {
        id: "env-5",
        platform: "Ubuntu",
        version: "20.04",
        deployment_env: "Kubernetes Worker Nodes (Cluster 04)",
        eol_date: "2025-04-02",
        lifecycle_phase: "End of Life",
        days_to_eol: -537,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "Ubuntu 24.04 LTS (Noble)",
        migration_status: "Migration Planned",
        business_owner: "Cloud Platform Ops",
        sourceType: "SPDX",
        threatIntel: getThreatIntel("Ubuntu", "20.04", true),
      },
      {
        id: "env-6",
        platform: "OpenSSL",
        version: "1.1.1",
        deployment_env: "Edge Ingress Load Balancer Envoy",
        eol_date: "2023-09-11",
        lifecycle_phase: "End of Life",
        days_to_eol: -1106,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "OpenSSL 3.0+ LTS",
        migration_status: "In Progress",
        business_owner: "NetOps Security",
        sourceType: "CycloneDX",
        threatIntel: getThreatIntel("OpenSSL", "1.1.1", true),
      },
      {
        id: "env-7",
        platform: ".NET",
        version: "8.0",
        deployment_env: "Inventory API Services Cluster",
        eol_date: "2026-11-10",
        lifecycle_phase: "Security Support",
        days_to_eol: 50,
        risk_level: "HIGH",
        target_upgrade_path: "Stay on .NET 8.0 LTS",
        migration_status: "No Action Needed",
        business_owner: "Supply Chain Services",
        sourceType: "CSV",
        threatIntel: getThreatIntel(".NET", "8.0", false),
      },
      {
        id: "env-8",
        platform: "Python",
        version: "3.12",
        deployment_env: "ML Model Training Runner",
        eol_date: "2028-10-02",
        lifecycle_phase: "Active Support",
        days_to_eol: 741,
        risk_level: "LOW",
        target_upgrade_path: "Stay on Python 3.12",
        migration_status: "No Action Needed",
        business_owner: "AI/ML Infrastructure",
        sourceType: "CSV",
        threatIntel: getThreatIntel("Python", "3.12", false),
      },
    ],
  },
  {
    id: "fleet-staging-k8s",
    name: "Staging Kubernetes Cluster",
    description:
      "Pre-production testing environment for microservices, data caches, and event runners.",
    sourceType: "Sample",
    isSample: true,
    createdAt: "2026-09-15T00:00:00Z",
    updatedAt: "2026-10-20T00:00:00Z",
    environments: [
      {
        id: "stg-1",
        platform: "Node.js",
        version: "22",
        deployment_env: "Staging API Gateway (Canary)",
        eol_date: "2027-04-30",
        lifecycle_phase: "Active Support",
        days_to_eol: 545,
        risk_level: "LOW",
        target_upgrade_path: "Stay on Node.js 22 LTS",
        migration_status: "No Action Needed",
        business_owner: "Platform Architecture",
        sourceType: "CycloneDX",
        threatIntel: getThreatIntel("Node.js", "22", false),
      },
      {
        id: "stg-2",
        platform: "Go",
        version: "1.22",
        deployment_env: "gRPC Auth Service (Staging)",
        eol_date: "2025-02-15",
        lifecycle_phase: "End of Life",
        days_to_eol: -580,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "Go 1.23+",
        migration_status: "In Progress",
        business_owner: "Security Core",
        sourceType: "SPDX",
        threatIntel: getThreatIntel("Go", "1.22", true),
      },
      {
        id: "stg-3",
        platform: "PostgreSQL",
        version: "16",
        deployment_env: "Test Relational Data Cluster",
        eol_date: "2028-11-09",
        lifecycle_phase: "Active Support",
        days_to_eol: 735,
        risk_level: "LOW",
        target_upgrade_path: "Stay on PostgreSQL 16",
        migration_status: "No Action Needed",
        business_owner: "Database Ops",
        sourceType: "CSV",
        threatIntel: getThreatIntel("PostgreSQL", "16", false),
      },
      {
        id: "stg-4",
        platform: "Alpine Linux",
        version: "3.19",
        deployment_env: "Stateless Microservice Base Pods",
        eol_date: "2025-11-01",
        lifecycle_phase: "End of Life",
        days_to_eol: -320,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "Alpine Linux 3.20+",
        migration_status: "Migration Planned",
        business_owner: "Cloud Platform Ops",
        sourceType: "CycloneDX",
        threatIntel: getThreatIntel("Alpine Linux", "3.19", true),
      },
      {
        id: "stg-5",
        platform: "Redis",
        version: "7.2",
        deployment_env: "Session Cache Cluster (Staging)",
        eol_date: "2026-10-31",
        lifecycle_phase: "Security Support",
        days_to_eol: 38,
        risk_level: "HIGH",
        target_upgrade_path: "Redis 7.4 / Valkey",
        migration_status: "Migration Planned",
        business_owner: "Platform Architecture",
        sourceType: "CSV",
        threatIntel: getThreatIntel("Redis", "7.2", false),
      },
    ],
  },
  {
    id: "fleet-onprem-core",
    name: "On-Premises Banking Core",
    description: "Air-gapped mainframe, payment settlement, and core transactional databases.",
    sourceType: "Sample",
    isSample: true,
    createdAt: "2026-08-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    environments: [
      {
        id: "onp-1",
        platform: "Java",
        version: "8",
        deployment_env: "Core Clearing House Settlement Switch",
        eol_date: "2030-12-31",
        lifecycle_phase: "Extended Commercial Support",
        days_to_eol: 1520,
        risk_level: "HIGH",
        target_upgrade_path: "Java 21 LTS",
        migration_status: "Migration Planned",
        business_owner: "FinTech Settlement",
        sourceType: "CSV",
        threatIntel: getThreatIntel("Java", "8", false),
      },
      {
        id: "onp-2",
        platform: "RHEL",
        version: "7",
        deployment_env: "Vault Financial Transaction Engine",
        eol_date: "2024-06-30",
        lifecycle_phase: "End of Life",
        days_to_eol: -810,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "RHEL 9 / Rocky Linux 9",
        migration_status: "In Progress",
        business_owner: "Core Infrastructure",
        sourceType: "Manual",
        threatIntel: getThreatIntel("RHEL", "7", true),
      },
      {
        id: "onp-3",
        platform: "Apache HTTP Server",
        version: "2.4.52",
        deployment_env: "B2B Secure Partner Gateway",
        eol_date: "2024-03-01",
        lifecycle_phase: "End of Life",
        days_to_eol: -920,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "Apache 2.4.62+",
        migration_status: "Migration Planned",
        business_owner: "Partner Integration",
        sourceType: "CycloneDX",
        threatIntel: getThreatIntel("Apache HTTP Server", "2.4.52", true),
      },
      {
        id: "onp-4",
        platform: "Python",
        version: "2.7",
        deployment_env: "Legacy Batch Settlement Reports",
        eol_date: "2020-01-01",
        lifecycle_phase: "End of Life",
        days_to_eol: -2450,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "Python 3.12 LTS",
        migration_status: "In Progress",
        business_owner: "Finance Reporting",
        sourceType: "CSV",
        threatIntel: getThreatIntel("Python", "2.7", true),
      },
      {
        id: "onp-5",
        platform: "PostgreSQL",
        version: "11",
        deployment_env: "Historical Ledger Storage Node",
        eol_date: "2023-11-09",
        lifecycle_phase: "End of Life",
        days_to_eol: -1050,
        risk_level: "CRITICAL (EOL)",
        target_upgrade_path: "PostgreSQL 16 LTS",
        migration_status: "Migration Planned",
        business_owner: "Data Storage Core",
        sourceType: "SPDX",
        threatIntel: getThreatIntel("PostgreSQL", "11", true),
      },
    ],
  },
];

const STORAGE_KEY = "endoflife_saved_fleets_v1";

/**
 * Load user custom fleets from localStorage
 */
export function loadLocalFleets(): FleetInventory[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Save user custom fleets to localStorage
 */
export function saveLocalFleets(fleets: FleetInventory[]): void {
  if (typeof window === "undefined" || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fleets));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Save or update a single fleet in local storage
 */
export function saveFleetLocally(fleet: FleetInventory): FleetInventory[] {
  const current = loadLocalFleets();
  const existingIndex = current.findIndex((f) => f.id === fleet.id);
  let updated: FleetInventory[];
  if (existingIndex >= 0) {
    updated = [...current];
    updated[existingIndex] = { ...fleet, updatedAt: new Date().toISOString() };
  } else {
    updated = [fleet, ...current];
  }
  saveLocalFleets(updated);
  return updated;
}

/**
 * Delete a fleet from local storage
 */
export function deleteFleetLocally(fleetId: string): FleetInventory[] {
  const current = loadLocalFleets();
  const updated = current.filter((f) => f.id !== fleetId);
  saveLocalFleets(updated);
  return updated;
}

/**
 * Sync fleet environments to Supabase fleets and environment_inventories tables
 */
export async function syncFleetToSupabase(
  fleet: FleetInventory,
  ownerId: string,
): Promise<{ success: boolean; count: number; error?: string }> {
  try {
    // 1. Upsert into dedicated fleets table
    try {
      await getFleetsTableClient()
        .from("fleets")
        .upsert(
          {
            owner_id: ownerId,
            name: fleet.name,
            description: fleet.description ?? "",
            environment_tag: fleet.environmentTag ?? "production",
            source_type: fleet.sourceType ?? "Custom",
            environments: fleet.environments as unknown as Json,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "owner_id,name" },
        );
    } catch {
      // Best-effort if table migration is pending
    }

    // 2. Also keep environment_inventories in sync for relational queries / scheduled alert jobs
    await supabase
      .from("environment_inventories")
      .delete()
      .eq("owner_id", ownerId)
      .eq("environment", fleet.name);

    if (fleet.environments.length === 0) {
      return { success: true, count: 0 };
    }

    const records = fleet.environments.map((env) => {
      let riskStatus: "supported" | "approaching_eol" | "end_of_life" = "supported";
      if (env.risk_level === "CRITICAL (EOL)") riskStatus = "end_of_life";
      else if (env.risk_level === "HIGH") riskStatus = "approaching_eol";

      return {
        owner_id: ownerId,
        environment: fleet.name,
        product_name: env.platform,
        installed_version: env.version,
        eol_date: env.eol_date,
        business_owner: env.business_owner ?? null,
        migration_status: env.migration_status ?? "Planned",
        risk_status: riskStatus,
      };
    });

    const { error } = await supabase.from("environment_inventories").insert(records);
    if (error) throw error;

    return { success: true, count: records.length };
  } catch (err) {
    return {
      success: false,
      count: 0,
      error: err instanceof Error ? err.message : "Failed to sync fleet to database",
    };
  }
}

/**
 * Fetch user saved fleets from Supabase fleets and environment_inventories
 */
export async function fetchSupabaseFleets(ownerId: string): Promise<FleetInventory[]> {
  try {
    // 1. Try querying dedicated fleets table
    try {
      const { data: fleetRows, error: fleetErr } = await getFleetsTableClient()
        .from("fleets")
        .select("*")
        .eq("owner_id", ownerId)
        .order("updated_at", { ascending: false });

      if (!fleetErr && fleetRows && fleetRows.length > 0) {
        return (fleetRows as Array<Record<string, unknown>>).map((row): FleetInventory => {
          const envTag = row["environment_tag"] as
            FleetInventory["environmentTag"] | null | undefined;
          const desc = typeof row["description"] === "string" ? row["description"] : undefined;
          return {
            id: String(row["id"] ?? ""),
            name: String(row["name"] ?? ""),
            ...(desc !== undefined ? { description: desc } : {}),
            ...(envTag ? { environmentTag: envTag } : {}),
            sourceType: (row["source_type"] as FleetInventory["sourceType"]) || "Custom",
            isSample: false,
            createdAt: String(row["created_at"] ?? ""),
            updatedAt: String(row["updated_at"] ?? ""),
            environments: (Array.isArray(row["environments"])
              ? row["environments"]
              : []) as SbomParsedEnvironment[],
          };
        });
      }
    } catch {
      // Fall through to environment_inventories
    }

    // 2. Fallback to grouping environment_inventories
    const { data, error } = await supabase
      .from("environment_inventories")
      .select("*")
      .eq("owner_id", ownerId)
      .order("created_at", { ascending: false });

    if (error || !data || data.length === 0) return [];

    // Group rows by environment name
    const grouped = new Map<string, typeof data>();
    for (const row of data) {
      const list = grouped.get(row.environment) || [];
      list.push(row);
      grouped.set(row.environment, list);
    }

    const cloudFleets: FleetInventory[] = [];
    for (const [envName, rows] of grouped.entries()) {
      const firstRow = rows[0]!;
      const environments: SbomParsedEnvironment[] = rows.map((r) => {
        const isEol = r.risk_status === "end_of_life";
        const threatIntel = getThreatIntel(r.product_name, r.installed_version, isEol);
        let daysToEol = 9999;
        if (r.eol_date) {
          const diff = new Date(`${r.eol_date}T00:00:00`).getTime() - Date.now();
          daysToEol = Math.ceil(diff / (1000 * 60 * 60 * 24));
        }

        let riskLevel: "CRITICAL (EOL)" | "HIGH" | "LOW" = "LOW";
        if (r.risk_status === "end_of_life" || threatIntel.hasCisaKev) riskLevel = "CRITICAL (EOL)";
        else if (r.risk_status === "approaching_eol") riskLevel = "HIGH";

        return {
          id: `cloud-${r.id}`,
          platform: r.product_name,
          version: r.installed_version,
          deployment_env: r.environment,
          eol_date: r.eol_date,
          lifecycle_phase: isEol
            ? "End of Life"
            : daysToEol <= 180
              ? "Security Support (< 6 Mo)"
              : "Active Support",
          days_to_eol: daysToEol,
          risk_level: riskLevel,
          target_upgrade_path:
            threatIntel.recommendedUpgrade?.targetVersion || `${r.product_name} (Latest LTS)`,
          migration_status:
            r.migration_status === "In Progress"
              ? "In Progress"
              : r.migration_status === "No Action Needed"
                ? "No Action Needed"
                : "Migration Planned",
          business_owner: r.business_owner ?? "Enterprise Fleet",
          sourceType: "Manual",
          threatIntel,
        };
      });

      cloudFleets.push({
        id: `cloud-fleet-${encodeURIComponent(envName)}`,
        name: envName,
        description: `Persisted cloud inventory with ${rows.length} software workloads.`,
        environmentTag: "production",
        sourceType: "Custom",
        isSample: false,
        createdAt: firstRow.created_at,
        updatedAt: firstRow.updated_at,
        environments,
      });
    }

    return cloudFleets;
  } catch {
    return [];
  }
}

export const TARGET_OVERRIDES_KEY = "endoflife_fleet_target_overrides_v1";

export function loadTargetOverrides(): Record<
  string,
  { target_upgrade_path: string; migration_status: string }
> {
  if (typeof window === "undefined" || !window.localStorage) return {};
  try {
    const raw = window.localStorage.getItem(TARGET_OVERRIDES_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

/**
 * Updates an asset's migration target path and marks it as Planned in local/demo storage.
 */
export function updateFleetAssetTarget(
  fleetIdOrName: string,
  assetEnv: string,
  assetPlatform: string,
  assetVersion: string,
  targetUpgradePath: string,
): void {
  const key = JSON.stringify([
    assetEnv.trim(),
    assetPlatform.trim().toLowerCase(),
    assetVersion.trim(),
  ]);

  if (typeof window !== "undefined" && window.localStorage) {
    // 1. Save to demo action tracking
    try {
      const demoKey = "endoflife_action_status_demo_v1";
      const existingDemo = JSON.parse(window.localStorage.getItem(demoKey) || "{}");
      existingDemo[key] = {
        status: "Planned",
        updatedAt: new Date().toISOString(),
      };
      window.localStorage.setItem(demoKey, JSON.stringify(existingDemo));
    } catch {
      // ignore
    }

    // 2. Save to target overrides
    try {
      const overrides = loadTargetOverrides();
      overrides[key] = {
        target_upgrade_path: targetUpgradePath,
        migration_status: "Migration Planned",
      };
      window.localStorage.setItem(TARGET_OVERRIDES_KEY, JSON.stringify(overrides));
    } catch {
      // ignore
    }

    // 3. Update saved local fleets if any match
    try {
      const localFleets = loadLocalFleets();
      let updatedAny = false;
      const updatedFleets = localFleets.map((fleet) => {
        if (
          !fleetIdOrName ||
          fleet.id === fleetIdOrName ||
          fleet.name.toLowerCase() === fleetIdOrName.toLowerCase()
        ) {
          const envs = fleet.environments.map((env) => {
            if (
              (!assetEnv || env.deployment_env.toLowerCase() === assetEnv.toLowerCase()) &&
              env.platform.toLowerCase() === assetPlatform.toLowerCase() &&
              env.version.toLowerCase() === assetVersion.toLowerCase()
            ) {
              updatedAny = true;
              return {
                ...env,
                target_upgrade_path: targetUpgradePath,
                migration_status: "Migration Planned",
              };
            }
            return env;
          });
          return { ...fleet, environments: envs, updatedAt: new Date().toISOString() };
        }
        return fleet;
      });

      if (updatedAny) {
        saveLocalFleets(updatedFleets as FleetInventory[]);
      }
    } catch {
      // ignore
    }
  }
}

/**
 * Dynamically recomputes `days_to_eol`, `risk_level`, and `lifecycle_phase`
 * against today's UTC date so preset and saved fleets never show stale countdowns.
 */
export function recomputeEnvironmentTimeline(env: SbomParsedEnvironment): SbomParsedEnvironment {
  if (!env.eol_date) {
    return env;
  }
  const match = env.eol_date.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return env;
  const eolUtc = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(eolUtc)) return env;

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const days = Math.round((eolUtc - todayUtc) / 86_400_000);

  let risk_level: SbomParsedEnvironment["risk_level"] = "LOW";
  let lifecycle_phase = "Active Support";
  if (days < 0) {
    risk_level = "CRITICAL (EOL)";
    lifecycle_phase = "End of Life";
  } else if (days <= 180) {
    risk_level = "HIGH";
    lifecycle_phase = "Security Support (< 6 Mo)";
  }

  if (env.threatIntel?.hasCisaKev) {
    risk_level = "CRITICAL (EOL)";
  }

  return {
    ...env,
    days_to_eol: days,
    risk_level,
    lifecycle_phase,
  };
}

/**
 * Applies target path and status overrides to environment lists and refreshes dynamic UTC countdowns.
 */
export function applyFleetTargetOverrides(
  environments: SbomParsedEnvironment[],
): SbomParsedEnvironment[] {
  const overrides = loadTargetOverrides();

  return environments.map((rawEnv) => {
    const env = recomputeEnvironmentTimeline(rawEnv);
    const key = JSON.stringify([
      env.deployment_env.trim(),
      env.platform.trim().toLowerCase(),
      env.version.trim(),
    ]);
    const override = overrides[key];
    if (override) {
      return {
        ...env,
        target_upgrade_path: override.target_upgrade_path,
        migration_status: override.migration_status as SbomParsedEnvironment["migration_status"],
      };
    }
    return env;
  });
}
