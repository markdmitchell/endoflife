/**
 * CI/CD Quality Gate & Manifest Lifecycle Auditor
 *
 * Powers `POST /api/v1/audit`, the in-app CI/CD Quality Gate generator, and
 * manifest evaluation across CycloneDX, SPDX, Trivy, Syft, package.json,
 * Dockerfile, requirements.txt, and go.mod.
 */

import type { CatalogProduct } from "./catalog";
import { getThreatIntel } from "./threat-intel";

export type ManifestFormat =
  | "CycloneDX"
  | "SPDX"
  | "Trivy"
  | "Syft"
  | "package.json"
  | "Dockerfile"
  | "requirements.txt"
  | "go.mod"
  | "Custom";

export type GateComponentStatus = "SUPPORTED" | "APPROACHING_EOL" | "END_OF_LIFE";

export interface ExtractedDependency {
  name: string;
  version: string;
  source?: string;
}

export interface AuditPolicy {
  minDaysToEol: number;
  failOnEol: boolean;
  failOnApproaching: boolean;
  failOnKev: boolean;
}

export interface AuditComponentEvaluation {
  name: string;
  matchedProduct: string | null;
  version: string;
  status: GateComponentStatus;
  eolDate: string | null;
  daysToEol: number | null;
  hasCisaKev: boolean;
  cveIds: string[];
  complianceImpacts: string[];
  recommendedUpgrade: string;
  policyViolation: boolean;
  violationReason: string | null;
}

export interface AuditGateReport {
  pass: boolean;
  exitCode: 0 | 1;
  detectedFormat: ManifestFormat;
  evaluatedAt: string;
  policy: AuditPolicy;
  totalComponents: number;
  summary: {
    endOfLife: number;
    approachingEol: number;
    activeCisaKev: number;
    supported: number;
    violations: number;
  };
  components: AuditComponentEvaluation[];
  markdownSummary: string;
}

interface BuiltinCycleRule {
  prefix: string;
  eolDate: string;
  upgrade: string;
}

interface BuiltinProductRules {
  canonicalName: string;
  aliases: string[];
  defaultUpgrade: string;
  cycles: BuiltinCycleRule[];
}

/**
 * Deterministic baseline lifecycle table for core runtimes, OS base images,
 * databases, and web frameworks so CI/CD gates remain reliable even when
 * queried against sparse or offline catalogs.
 */
const BUILTIN_LIFECYCLE_RULES: BuiltinProductRules[] = [
  {
    canonicalName: "Node.js",
    aliases: ["node", "nodejs", "node.js"],
    defaultUpgrade: "Node.js 22 LTS",
    cycles: [
      { prefix: "14", eolDate: "2023-04-30", upgrade: "Node.js 22 LTS" },
      { prefix: "16", eolDate: "2023-09-11", upgrade: "Node.js 22 LTS" },
      { prefix: "18", eolDate: "2025-04-30", upgrade: "Node.js 22 LTS" },
      { prefix: "19", eolDate: "2023-06-01", upgrade: "Node.js 22 LTS" },
      { prefix: "20", eolDate: "2026-04-30", upgrade: "Node.js 22 LTS" },
      { prefix: "21", eolDate: "2024-06-01", upgrade: "Node.js 22 LTS" },
      { prefix: "22", eolDate: "2027-04-30", upgrade: "Node.js 24 LTS" },
      { prefix: "24", eolDate: "2028-04-30", upgrade: "Stay on Node.js 24 LTS" },
    ],
  },
  {
    canonicalName: "Python",
    aliases: ["python", "python3", "python2", "cpython"],
    defaultUpgrade: "Python 3.12 / 3.13",
    cycles: [
      { prefix: "2.", eolDate: "2020-01-01", upgrade: "Python 3.12" },
      { prefix: "3.7", eolDate: "2023-06-27", upgrade: "Python 3.12" },
      { prefix: "3.8", eolDate: "2024-10-07", upgrade: "Python 3.12" },
      { prefix: "3.9", eolDate: "2025-10-31", upgrade: "Python 3.12" },
      { prefix: "3.10", eolDate: "2026-10-04", upgrade: "Python 3.12" },
      { prefix: "3.11", eolDate: "2027-10-24", upgrade: "Python 3.13" },
      { prefix: "3.12", eolDate: "2028-10-02", upgrade: "Stay on Python 3.12" },
      { prefix: "3.13", eolDate: "2029-10-31", upgrade: "Stay on Python 3.13" },
    ],
  },
  {
    canonicalName: "Go",
    aliases: ["go", "golang"],
    defaultUpgrade: "Go 1.24",
    cycles: [
      { prefix: "1.19", eolDate: "2023-08-08", upgrade: "Go 1.24" },
      { prefix: "1.20", eolDate: "2024-02-06", upgrade: "Go 1.24" },
      { prefix: "1.21", eolDate: "2024-08-13", upgrade: "Go 1.24" },
      { prefix: "1.22", eolDate: "2025-02-11", upgrade: "Go 1.24" },
      { prefix: "1.23", eolDate: "2025-08-12", upgrade: "Go 1.24" },
      { prefix: "1.24", eolDate: "2027-02-15", upgrade: "Stay on Go 1.24" },
    ],
  },
  {
    canonicalName: "OpenSSL",
    aliases: ["openssl", "libssl", "libssl-dev", "libssl1.1", "libssl3"],
    defaultUpgrade: "OpenSSL 3.0 / 3.4 LTS",
    cycles: [
      { prefix: "1.0", eolDate: "2019-12-31", upgrade: "OpenSSL 3.0 LTS" },
      { prefix: "1.1", eolDate: "2023-09-11", upgrade: "OpenSSL 3.0 LTS" },
      { prefix: "3.0", eolDate: "2026-09-07", upgrade: "OpenSSL 3.4" },
      { prefix: "3.1", eolDate: "2025-03-14", upgrade: "OpenSSL 3.4" },
      { prefix: "3.2", eolDate: "2025-11-23", upgrade: "OpenSSL 3.4" },
      { prefix: "3.3", eolDate: "2026-04-09", upgrade: "OpenSSL 3.4" },
      { prefix: "3.4", eolDate: "2027-10-22", upgrade: "Stay on OpenSSL 3.4" },
    ],
  },
  {
    canonicalName: "PHP",
    aliases: ["php"],
    defaultUpgrade: "PHP 8.3 / 8.4",
    cycles: [
      { prefix: "7.", eolDate: "2022-11-28", upgrade: "PHP 8.3" },
      { prefix: "8.0", eolDate: "2023-11-26", upgrade: "PHP 8.3" },
      { prefix: "8.1", eolDate: "2025-12-31", upgrade: "PHP 8.3" },
      { prefix: "8.2", eolDate: "2026-12-31", upgrade: "PHP 8.4" },
      { prefix: "8.3", eolDate: "2027-12-31", upgrade: "Stay on PHP 8.3" },
      { prefix: "8.4", eolDate: "2028-12-31", upgrade: "Stay on PHP 8.4" },
    ],
  },
  {
    canonicalName: "PostgreSQL",
    aliases: ["postgres", "postgresql", "libpq"],
    defaultUpgrade: "PostgreSQL 16 / 17",
    cycles: [
      { prefix: "11", eolDate: "2023-11-09", upgrade: "PostgreSQL 16" },
      { prefix: "12", eolDate: "2024-11-21", upgrade: "PostgreSQL 16" },
      { prefix: "13", eolDate: "2025-11-13", upgrade: "PostgreSQL 17" },
      { prefix: "14", eolDate: "2026-11-12", upgrade: "PostgreSQL 17" },
      { prefix: "15", eolDate: "2027-11-11", upgrade: "PostgreSQL 17" },
      { prefix: "16", eolDate: "2028-11-09", upgrade: "Stay on PostgreSQL 16" },
      { prefix: "17", eolDate: "2029-11-08", upgrade: "Stay on PostgreSQL 17" },
    ],
  },
  {
    canonicalName: "Ubuntu",
    aliases: ["ubuntu"],
    defaultUpgrade: "Ubuntu 24.04 LTS",
    cycles: [
      { prefix: "18.04", eolDate: "2023-05-31", upgrade: "Ubuntu 24.04 LTS" },
      { prefix: "20.04", eolDate: "2025-05-29", upgrade: "Ubuntu 24.04 LTS" },
      { prefix: "22.04", eolDate: "2027-06-01", upgrade: "Ubuntu 24.04 LTS" },
      { prefix: "24.04", eolDate: "2029-05-31", upgrade: "Stay on Ubuntu 24.04 LTS" },
    ],
  },
  {
    canonicalName: "Alpine Linux",
    aliases: ["alpine"],
    defaultUpgrade: "Alpine 3.21",
    cycles: [
      { prefix: "3.16", eolDate: "2024-05-23", upgrade: "Alpine 3.21" },
      { prefix: "3.17", eolDate: "2024-11-22", upgrade: "Alpine 3.21" },
      { prefix: "3.18", eolDate: "2025-05-09", upgrade: "Alpine 3.21" },
      { prefix: "3.19", eolDate: "2025-11-01", upgrade: "Alpine 3.21" },
      { prefix: "3.20", eolDate: "2026-04-01", upgrade: "Alpine 3.21" },
      { prefix: "3.21", eolDate: "2026-11-01", upgrade: "Alpine 3.22" },
      { prefix: "3.22", eolDate: "2027-05-01", upgrade: "Stay on Alpine 3.22" },
    ],
  },
  {
    canonicalName: "Debian",
    aliases: ["debian"],
    defaultUpgrade: "Debian 12 (Bookworm)",
    cycles: [
      { prefix: "10", eolDate: "2024-06-30", upgrade: "Debian 12" },
      { prefix: "11", eolDate: "2026-08-31", upgrade: "Debian 12" },
      { prefix: "12", eolDate: "2028-06-10", upgrade: "Stay on Debian 12" },
    ],
  },
  {
    canonicalName: "Red Hat Enterprise Linux",
    aliases: ["rhel", "redhat"],
    defaultUpgrade: "RHEL 9",
    cycles: [
      { prefix: "7", eolDate: "2024-06-30", upgrade: "RHEL 9" },
      { prefix: "8", eolDate: "2029-05-31", upgrade: "RHEL 9" },
      { prefix: "9", eolDate: "2032-05-31", upgrade: "Stay on RHEL 9" },
    ],
  },
  {
    canonicalName: "OpenJDK",
    aliases: [
      "openjdk",
      "java",
      "eclipse-temurin",
      "temurin",
      "corretto",
      "amazoncorretto",
      "zulu",
    ],
    defaultUpgrade: "OpenJDK 21 LTS",
    cycles: [
      { prefix: "8", eolDate: "2026-11-30", upgrade: "OpenJDK 21 LTS" },
      { prefix: "11", eolDate: "2027-10-31", upgrade: "OpenJDK 21 LTS" },
      { prefix: "17", eolDate: "2027-10-31", upgrade: "OpenJDK 21 LTS" },
      { prefix: "20", eolDate: "2023-09-19", upgrade: "OpenJDK 21 LTS" },
      { prefix: "21", eolDate: "2029-09-30", upgrade: "Stay on OpenJDK 21 LTS" },
    ],
  },
  {
    canonicalName: ".NET",
    aliases: ["dotnet", ".net", "mcr.microsoft.com/dotnet/aspnet", "mcr.microsoft.com/dotnet/sdk"],
    defaultUpgrade: ".NET 8.0 / 10.0 LTS",
    cycles: [
      { prefix: "6.0", eolDate: "2024-11-12", upgrade: ".NET 8.0 LTS" },
      { prefix: "7.0", eolDate: "2024-05-14", upgrade: ".NET 8.0 LTS" },
      { prefix: "8.0", eolDate: "2026-11-10", upgrade: ".NET 10.0 LTS" },
      { prefix: "9.0", eolDate: "2026-05-12", upgrade: ".NET 10.0 LTS" },
      { prefix: "10.0", eolDate: "2028-11-14", upgrade: "Stay on .NET 10.0 LTS" },
    ],
  },
  {
    canonicalName: "Redis",
    aliases: ["redis"],
    defaultUpgrade: "Redis 7.4",
    cycles: [
      { prefix: "6.0", eolDate: "2023-05-01", upgrade: "Redis 7.4" },
      { prefix: "6.2", eolDate: "2024-08-31", upgrade: "Redis 7.4" },
      { prefix: "7.0", eolDate: "2025-06-30", upgrade: "Redis 7.4" },
      { prefix: "7.2", eolDate: "2027-08-31", upgrade: "Stay on Redis 7.2 / 7.4" },
      { prefix: "7.4", eolDate: "2028-07-31", upgrade: "Stay on Redis 7.4" },
    ],
  },
  {
    canonicalName: "NGINX",
    aliases: ["nginx"],
    defaultUpgrade: "NGINX 1.28",
    cycles: [
      { prefix: "1.22", eolDate: "2024-05-29", upgrade: "NGINX 1.28" },
      { prefix: "1.24", eolDate: "2025-04-16", upgrade: "NGINX 1.28" },
      { prefix: "1.26", eolDate: "2026-04-23", upgrade: "NGINX 1.28" },
      { prefix: "1.28", eolDate: "2027-04-30", upgrade: "Stay on NGINX 1.28" },
    ],
  },
  {
    canonicalName: "Kubernetes",
    aliases: ["kubernetes", "k8s"],
    defaultUpgrade: "Kubernetes 1.32",
    cycles: [
      { prefix: "1.25", eolDate: "2023-10-27", upgrade: "Kubernetes 1.32" },
      { prefix: "1.26", eolDate: "2024-02-24", upgrade: "Kubernetes 1.32" },
      { prefix: "1.27", eolDate: "2024-06-28", upgrade: "Kubernetes 1.32" },
      { prefix: "1.28", eolDate: "2024-11-28", upgrade: "Kubernetes 1.32" },
      { prefix: "1.29", eolDate: "2025-02-28", upgrade: "Kubernetes 1.32" },
      { prefix: "1.30", eolDate: "2025-06-28", upgrade: "Kubernetes 1.32" },
      { prefix: "1.31", eolDate: "2025-10-28", upgrade: "Kubernetes 1.32" },
      { prefix: "1.32", eolDate: "2027-02-28", upgrade: "Stay on Kubernetes 1.32" },
    ],
  },
  {
    canonicalName: "Django",
    aliases: ["django"],
    defaultUpgrade: "Django 5.2 LTS",
    cycles: [
      { prefix: "3.2", eolDate: "2024-04-01", upgrade: "Django 5.2 LTS" },
      { prefix: "4.0", eolDate: "2023-04-01", upgrade: "Django 5.2 LTS" },
      { prefix: "4.1", eolDate: "2023-12-01", upgrade: "Django 5.2 LTS" },
      { prefix: "4.2", eolDate: "2026-04-30", upgrade: "Django 5.2 LTS" },
      { prefix: "5.2", eolDate: "2028-04-30", upgrade: "Stay on Django 5.2 LTS" },
    ],
  },
  {
    canonicalName: "React",
    aliases: ["react", "react-dom"],
    defaultUpgrade: "React 19",
    cycles: [
      { prefix: "16", eolDate: "2022-06-14", upgrade: "React 19" },
      { prefix: "17", eolDate: "2024-04-25", upgrade: "React 19" },
      { prefix: "18", eolDate: "2027-12-31", upgrade: "React 19" },
      { prefix: "19", eolDate: "2029-12-31", upgrade: "Stay on React 19" },
    ],
  },
  {
    canonicalName: "Next.js",
    aliases: ["next", "nextjs"],
    defaultUpgrade: "Next.js 15",
    cycles: [
      { prefix: "12", eolDate: "2024-10-26", upgrade: "Next.js 15" },
      { prefix: "13", eolDate: "2025-09-20", upgrade: "Next.js 15" },
      { prefix: "14", eolDate: "2026-10-26", upgrade: "Next.js 15" },
      { prefix: "15", eolDate: "2028-10-21", upgrade: "Stay on Next.js 15" },
    ],
  },
];

function cleanVersionSpecifier(rawVersion: string): string {
  return rawVersion
    .trim()
    .replace(/^[~^>=<v\s]+/i, "")
    .split(/\s*\|\|\s*/)[0]!
    .split(/\s+/)[0]!
    .replace(/-(slim|alpine.*|bullseye|bookworm|buster|jammy|noble|jre|jdk).*$/i, "")
    .trim();
}

/**
 * Extracts normalized `{ name, version }` pairs from SBOMs or developer manifests:
 * CycloneDX, SPDX, Trivy, Syft, package.json, Dockerfile, requirements.txt, and go.mod.
 */
export function extractManifestComponents(
  rawText: string,
  filename = "",
): { format: ManifestFormat; components: ExtractedDependency[] } {
  const trimmed = rawText.trim();
  const lowerFilename = filename.toLowerCase();

  // Attempt JSON formats first
  if (trimmed.startsWith("{")) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      throw new Error("Invalid JSON manifest document.");
    }

    // 1. CycloneDX
    if (parsed["bomFormat"] === "CycloneDX" || Array.isArray(parsed["components"])) {
      const comps = (parsed["components"] as Array<Record<string, unknown>>) || [];
      return {
        format: "CycloneDX",
        components: comps
          .filter((c) => typeof c["name"] === "string")
          .map((c) => ({
            name: String(c["name"]),
            version: cleanVersionSpecifier(String(c["version"] ?? "unknown")),
            source: "CycloneDX",
          })),
      };
    }

    // 2. SPDX
    if (parsed["spdxVersion"] || Array.isArray(parsed["packages"])) {
      const pkgs = (parsed["packages"] as Array<Record<string, unknown>>) || [];
      return {
        format: "SPDX",
        components: pkgs
          .filter((p) => typeof p["name"] === "string")
          .map((p) => ({
            name: String(p["name"]),
            version: cleanVersionSpecifier(String(p["versionInfo"] ?? p["version"] ?? "unknown")),
            source: "SPDX",
          })),
      };
    }

    // 3. Trivy
    if (parsed["SchemaVersion"] === 2 || Array.isArray(parsed["Results"])) {
      const results = (parsed["Results"] as Array<Record<string, unknown>>) || [];
      const extracted: ExtractedDependency[] = [];
      for (const r of results) {
        const pkgs = (r["Packages"] as Array<Record<string, unknown>>) || [];
        for (const p of pkgs) {
          if (typeof p["Name"] === "string") {
            extracted.push({
              name: String(p["Name"]),
              version: cleanVersionSpecifier(String(p["Version"] ?? "unknown")),
              source: "Trivy",
            });
          }
        }
      }
      return { format: "Trivy", components: extracted };
    }

    // 4. Syft
    if (Array.isArray(parsed["artifacts"])) {
      const artifacts = parsed["artifacts"] as Array<Record<string, unknown>>;
      return {
        format: "Syft",
        components: artifacts
          .filter((a) => typeof a["name"] === "string")
          .map((a) => ({
            name: String(a["name"]),
            version: cleanVersionSpecifier(String(a["version"] ?? "unknown")),
            source: "Syft",
          })),
      };
    }

    // 5. package.json
    if (
      lowerFilename.endsWith("package.json") ||
      typeof parsed["dependencies"] === "object" ||
      typeof parsed["devDependencies"] === "object" ||
      typeof parsed["engines"] === "object"
    ) {
      const extracted: ExtractedDependency[] = [];
      const engines = parsed["engines"] as Record<string, unknown> | undefined;
      if (engines && typeof engines["node"] === "string") {
        extracted.push({
          name: "nodejs",
          version: cleanVersionSpecifier(engines["node"]),
          source: "package.json#engines",
        });
      }

      const depBuckets = [
        parsed["dependencies"] as Record<string, unknown> | undefined,
        parsed["devDependencies"] as Record<string, unknown> | undefined,
      ];
      for (const bucket of depBuckets) {
        if (!bucket || typeof bucket !== "object") continue;
        for (const [depName, spec] of Object.entries(bucket)) {
          if (typeof spec !== "string") continue;
          const cleanVer = cleanVersionSpecifier(spec);
          if (cleanVer && /^\d/.test(cleanVer)) {
            extracted.push({
              name: depName,
              version: cleanVer,
              source: "package.json",
            });
          }
        }
      }
      return { format: "package.json", components: extracted };
    }
  }

  // 6. Dockerfile / Containerfile
  if (
    lowerFilename.includes("dockerfile") ||
    lowerFilename.includes("containerfile") ||
    /^FROM\s+[a-z0-9._/-]+/im.test(trimmed)
  ) {
    const extracted: ExtractedDependency[] = [];
    const lines = trimmed.split(/\r?\n/);
    for (const line of lines) {
      const fromMatch = line.trim().match(/^FROM\s+(?:--platform=\S+\s+)?([^\s#]+)/i);
      if (!fromMatch) continue;
      const imageSpec = fromMatch[1]!;
      if (imageSpec.toLowerCase() === "scratch") continue;

      const withoutDigest = imageSpec.split("@")[0]!;
      const [repoPath, rawTag] = withoutDigest.split(":");
      if (!repoPath || !rawTag || rawTag === "latest") continue;

      const baseName = repoPath.split("/").pop()!;
      const cleanVer = cleanVersionSpecifier(rawTag);
      if (cleanVer && /^\d/.test(cleanVer)) {
        extracted.push({
          name: baseName,
          version: cleanVer,
          source: "Dockerfile",
        });
      }

      // Also detect secondary OS tags such as `node:18-alpine3.18` or `python:3.11-bookworm`
      const alpineMatch = rawTag.match(/alpine(\d+\.\d+)/i);
      if (alpineMatch) {
        extracted.push({
          name: "alpine",
          version: alpineMatch[1]!,
          source: "Dockerfile (OS tag)",
        });
      } else if (/buster/i.test(rawTag)) {
        extracted.push({ name: "debian", version: "10", source: "Dockerfile (OS tag)" });
      } else if (/bullseye/i.test(rawTag)) {
        extracted.push({ name: "debian", version: "11", source: "Dockerfile (OS tag)" });
      } else if (/bookworm/i.test(rawTag)) {
        extracted.push({ name: "debian", version: "12", source: "Dockerfile (OS tag)" });
      } else if (/focal/i.test(rawTag)) {
        extracted.push({ name: "ubuntu", version: "20.04", source: "Dockerfile (OS tag)" });
      } else if (/jammy/i.test(rawTag)) {
        extracted.push({ name: "ubuntu", version: "22.04", source: "Dockerfile (OS tag)" });
      } else if (/noble/i.test(rawTag)) {
        extracted.push({ name: "ubuntu", version: "24.04", source: "Dockerfile (OS tag)" });
      }
    }
    return { format: "Dockerfile", components: extracted };
  }

  // 7. go.mod
  if (lowerFilename.endsWith("go.mod") || /^module\s+\S+/m.test(trimmed)) {
    const extracted: ExtractedDependency[] = [];
    const goDirective = trimmed.match(/^go\s+(\d+\.\d+(?:\.\d+)?)/m);
    if (goDirective) {
      extracted.push({
        name: "go",
        version: goDirective[1]!,
        source: "go.mod",
      });
    }
    return { format: "go.mod", components: extracted };
  }

  // 8. requirements.txt
  const reqLines = trimmed.split(/\r?\n/);
  const reqExtracted: ExtractedDependency[] = [];
  for (const rawLine of reqLines) {
    const line = rawLine.split("#")[0]!.trim();
    if (!line || line.startsWith("-")) continue;
    const match = line.match(
      /^([a-zA-Z0-9._-]+)(?:\[[^\]]+\])?\s*(?:==|~=|>=|<=)\s*([0-9][0-9a-zA-Z._-]*)/,
    );
    if (match) {
      reqExtracted.push({
        name: match[1]!,
        version: cleanVersionSpecifier(match[2]!),
        source: "requirements.txt",
      });
    }
  }
  if (reqExtracted.length > 0 || lowerFilename.endsWith("requirements.txt")) {
    return { format: "requirements.txt", components: reqExtracted };
  }

  throw new Error(
    "Unrecognized manifest format. Supported formats: CycloneDX, SPDX, Trivy, Syft, package.json, Dockerfile, requirements.txt, and go.mod.",
  );
}

function normalizeLookupName(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/^pkg:[a-z0-9-_.]+\//, "")
    .replace(/^@[a-z0-9-_.]+\//, "")
    .replace(/-dev$|-common$/, "");
}

function matchCyclePrefix(version: string, cyclePrefix: string): boolean {
  const v = version.trim();
  const c = cyclePrefix.trim();
  if (!v || !c) return false;
  if (c.endsWith(".")) return v.startsWith(c);
  return v === c || v.startsWith(`${c}.`) || v.startsWith(`${c}-`);
}

/**
 * Evaluates a list of dependencies against the live catalog + built-in baseline
 * and returns a policy gate verdict.
 */
export function evaluateAuditComponents(
  dependencies: ExtractedDependency[],
  options?: {
    catalog?: CatalogProduct[] | undefined;
    detectedFormat?: ManifestFormat | undefined;
    policy?: Partial<AuditPolicy> | undefined;
    nowMs?: number | undefined;
  },
): AuditGateReport {
  const nowMs = options?.nowMs ?? Date.now();
  const catalog = options?.catalog ?? [];
  const policy: AuditPolicy = {
    minDaysToEol: options?.policy?.minDaysToEol ?? 30,
    failOnEol: options?.policy?.failOnEol ?? true,
    failOnApproaching: options?.policy?.failOnApproaching ?? true,
    failOnKev: options?.policy?.failOnKev ?? true,
  };

  const evaluations: AuditComponentEvaluation[] = dependencies.map((dep) => {
    const norm = normalizeLookupName(dep.name);
    const ver = cleanVersionSpecifier(dep.version);

    let matchedProductName: string | null = null;
    let eolDate: string | null = null;
    let recommendedUpgrade = "Current";

    // 1. Check live catalog first if available
    const catMatch = catalog.find((p) => {
      const slug = p.slug.toLowerCase();
      const name = p.name.toLowerCase();
      return slug === norm || name === norm;
    });

    if (catMatch) {
      matchedProductName = catMatch.name;
      const cycles = Array.isArray(catMatch.release_cycles) ? catMatch.release_cycles : [];
      const matchedCycle = cycles.find((c) => matchCyclePrefix(ver, c.cycle));
      if (matchedCycle?.eol_date) {
        eolDate = matchedCycle.eol_date;
      }
      const supported = cycles.find((c) => c.status === "supported");
      if (supported) {
        recommendedUpgrade = `${catMatch.name} ${supported.cycle}`;
      }
    }

    // 2. Enrich / fallback with deterministic built-in rules
    const builtin = BUILTIN_LIFECYCLE_RULES.find(
      (r) => r.aliases.includes(norm) || r.canonicalName.toLowerCase() === norm,
    );
    if (builtin) {
      if (!matchedProductName) matchedProductName = builtin.canonicalName;
      if (!eolDate) {
        const matchedRule = builtin.cycles.find((c) => matchCyclePrefix(ver, c.prefix));
        if (matchedRule) {
          eolDate = matchedRule.eolDate;
          recommendedUpgrade = matchedRule.upgrade;
        } else if (recommendedUpgrade === "Current") {
          recommendedUpgrade = builtin.defaultUpgrade;
        }
      }
    }

    // 3. Calculate days to EOL and lifecycle gate status
    let daysToEol: number | null = null;
    let status: GateComponentStatus = "SUPPORTED";
    if (eolDate) {
      const eolMs = new Date(`${eolDate}T00:00:00Z`).getTime();
      if (!Number.isNaN(eolMs)) {
        daysToEol = Math.ceil((eolMs - nowMs) / 86_400_000);
        if (daysToEol < 0) {
          status = "END_OF_LIFE";
        } else if (daysToEol <= Math.max(30, policy.minDaysToEol)) {
          status = "APPROACHING_EOL";
        }
      }
    }

    // 4. Correlate CISA KEV & compliance standards
    const isEol = status === "END_OF_LIFE";
    const intel = getThreatIntel(matchedProductName || dep.name, ver, isEol);
    const hasCisaKev = intel.hasCisaKev;
    const cveIds = intel.knownExploitedCves.map((c) => c.cveId);
    const complianceImpacts = intel.complianceImpacts.map((c) => `${c.standard} ${c.section}`);
    if (recommendedUpgrade === "Current" && intel.recommendedUpgrade?.targetVersion) {
      recommendedUpgrade = intel.recommendedUpgrade.targetVersion;
    }

    // 5. Evaluate policy violation
    const reasons: string[] = [];
    if (hasCisaKev && policy.failOnKev) {
      reasons.push(`Active CISA KEV exploit (${cveIds[0] || "KEV"})`);
    }
    if (status === "END_OF_LIFE" && policy.failOnEol) {
      reasons.push(`End of Life (${eolDate})`);
    }
    if (
      daysToEol !== null &&
      daysToEol >= 0 &&
      daysToEol <= policy.minDaysToEol &&
      policy.failOnApproaching
    ) {
      reasons.push(`Within ${policy.minDaysToEol}-day EOL horizon (${daysToEol}d left)`);
    }

    return {
      name: dep.name,
      matchedProduct: matchedProductName,
      version: ver,
      status,
      eolDate,
      daysToEol,
      hasCisaKev,
      cveIds,
      complianceImpacts,
      recommendedUpgrade,
      policyViolation: reasons.length > 0,
      violationReason: reasons.length > 0 ? reasons.join("; ") : null,
    };
  });

  const endOfLife = evaluations.filter((e) => e.status === "END_OF_LIFE").length;
  const approachingEol = evaluations.filter((e) => e.status === "APPROACHING_EOL").length;
  const activeCisaKev = evaluations.filter((e) => e.hasCisaKev).length;
  const supported = evaluations.length - endOfLife - approachingEol;
  const violations = evaluations.filter((e) => e.policyViolation).length;
  const pass = violations === 0;

  const partialReport = {
    pass,
    exitCode: (pass ? 0 : 1) as 0 | 1,
    detectedFormat: options?.detectedFormat ?? "Custom",
    evaluatedAt: new Date(nowMs).toISOString(),
    policy,
    totalComponents: evaluations.length,
    summary: {
      endOfLife,
      approachingEol,
      activeCisaKev,
      supported,
      violations,
    },
    components: evaluations,
  };

  return {
    ...partialReport,
    markdownSummary: formatGitHubStepSummary(partialReport),
  };
}

/**
 * Formats an audit report as a GitHub Actions `$GITHUB_STEP_SUMMARY` Markdown document.
 */
export function formatGitHubStepSummary(report: Omit<AuditGateReport, "markdownSummary">): string {
  const badge = report.pass ? "✅ GATE PASSED" : "❌ GATE FAILED";
  const lines: string[] = [
    `## ${badge} — endoflife.tech Supply Chain Lifecycle Gate`,
    "",
    `- **Manifest Format:** \`${report.detectedFormat}\` (${report.totalComponents} components evaluated)`,
    `- **Policy Horizon:** Fail on EOL = \`${report.policy.failOnEol}\`, Min Horizon = \`${report.policy.minDaysToEol} days\`, Fail on CISA KEV = \`${report.policy.failOnKev}\``,
    `- **Summary:** **${report.summary.endOfLife}** End-of-Life · **${report.summary.approachingEol}** Approaching EOL · **${report.summary.activeCisaKev}** CISA KEV · **${report.summary.supported}** Supported`,
    "",
    "| Component | Version | Lifecycle Status | EOL Date | CISA KEV | Recommended Target |",
    "| :--- | :--- | :--- | :--- | :--- | :--- |",
  ];

  for (const c of report.components) {
    const statusLabel =
      c.status === "END_OF_LIFE"
        ? "🔴 END OF LIFE"
        : c.status === "APPROACHING_EOL"
          ? `🟡 APPROACHING (${c.daysToEol}d)`
          : "🟢 SUPPORTED";
    const kevLabel = c.hasCisaKev ? `🚨 ${c.cveIds.join(", ") || "Active KEV"}` : "—";
    lines.push(
      `| \`${c.name}\` | \`${c.version}\` | ${statusLabel} | ${c.eolDate ?? "Active"} | ${kevLabel} | ${c.recommendedUpgrade} |`,
    );
  }

  return lines.join("\n");
}

/**
 * Generates a ready-to-commit `.github/workflows/eol-quality-gate.yml` workflow.
 */
export function generateGitHubWorkflowYaml(options?: {
  manifestPath?: string;
  minDaysToEol?: number;
  failOnKev?: boolean;
  allowEol?: boolean;
}): string {
  const manifestPath = options?.manifestPath || "package.json";
  const minDays = options?.minDaysToEol ?? 30;
  const allowFlag = options?.allowEol ? " --allow-eol" : "";
  const kevFlag = options?.failOnKev === false ? " --allow-kev" : "";

  return `name: Software EOL & Supply Chain Gate

on:
  pull_request:
    branches: [main, master]
  push:
    branches: [main]
  schedule:
    - cron: "0 8 * * 1" # Weekly Monday morning lifecycle check

permissions:
  contents: read

jobs:
  lifecycle-quality-gate:
    name: Enforce Software Currency (endoflife.tech)
    runs-on: ubuntu-latest
    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "22"

      - name: Audit dependencies against endoflife.tech
        env:
          ENDOFLIFE_API_URL: "https://endoflife.tech"
        run: |
          npx --yes github:markdmitchell/endoflife "${manifestPath}" --min-days ${minDays}${allowFlag}${kevFlag} --github-summary
`;
}
