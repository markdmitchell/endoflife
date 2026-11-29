/**
 * Privacy-Preserving OSV.dev Batch Vulnerability Resolver (`POST /api/v1/vulns/batch`)
 *
 * Queries Google's public Open Source Insights (`https://api.osv.dev/v1/querybatch`)
 * using ONLY anonymous open-source `(purl / ecosystem, name, version)` tuples—never
 * internal hostnames, fleet names, or business owner labels.
 */

export interface OsvBatchQueryItem {
  key?: string | undefined;
  name: string;
  version: string;
  purl?: string | undefined;
  ecosystem?: string | undefined;
}

export interface OsvPackageVulnerabilityResult {
  key?: string | undefined;
  name: string;
  version: string;
  vulnCount: number;
  advisoryIds: string[];
  topSummary: string | null;
}

export const OSV_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
} as const;

const JSON_HEADERS = {
  ...OSV_CORS_HEADERS,
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=600, s-maxage=3600",
} as const;

const MAX_PACKAGES = 200;

function inferOsvEcosystem(name: string, purl?: string): string | null {
  if (purl) {
    const m = purl.toLowerCase().match(/^pkg:([a-z0-9_.-]+)\//);
    if (m) {
      const type = m[1]!;
      if (type === "npm") return "npm";
      if (type === "pypi") return "PyPI";
      if (type === "golang") return "Go";
      if (type === "maven") return "Maven";
      if (type === "nuget") return "NuGet";
      if (type === "composer") return "Packagist";
      if (type === "gem") return "RubyGems";
      if (type === "cargo") return "crates.io";
    }
  }
  if (name.startsWith("@") || /^[a-z0-9-]+\/[a-z0-9-]+$/.test(name)) return "npm";
  if (name.includes(":")) return "Maven";
  return null;
}

function buildOsvQueryObject(item: OsvBatchQueryItem): Record<string, unknown> {
  const cleanVer = item.version.trim().replace(/^[~^>=<v\s]+/i, "");
  if (item.purl && item.purl.startsWith("pkg:") && !item.purl.startsWith("pkg:generic/")) {
    // Strip version from purl if OSV expects versionless purl + separate version, or pass purl with version
    const basePurl = item.purl.split("?")[0]!.split("@")[0]!;
    return {
      package: { purl: basePurl },
      version: cleanVer,
    };
  }

  const eco = item.ecosystem || inferOsvEcosystem(item.name, item.purl);
  if (eco) {
    return {
      package: { name: item.name.trim(), ecosystem: eco },
      version: cleanVer,
    };
  }

  return {
    package: { name: item.name.trim(), ecosystem: "PyPI" },
    version: cleanVer,
  };
}

export async function queryOsvBatch(
  packages: OsvBatchQueryItem[],
  fetchImpl: typeof fetch = fetch,
): Promise<OsvPackageVulnerabilityResult[]> {
  const bounded = packages
    .filter((p) => typeof p?.name === "string" && p.name.trim() && typeof p?.version === "string")
    .slice(0, MAX_PACKAGES);

  if (bounded.length === 0) return [];

  const results: OsvPackageVulnerabilityResult[] = [];

  for (let offset = 0; offset < bounded.length; offset += 100) {
    const chunk = bounded.slice(offset, offset + 100);
    const queries = chunk.map(buildOsvQueryObject);

    try {
      const res = await fetchImpl("https://api.osv.dev/v1/querybatch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ queries }),
        signal: AbortSignal.timeout(8000),
      });

      if (!res.ok) {
        for (const item of chunk) {
          results.push({
            ...(item.key ? { key: item.key } : {}),
            name: item.name,
            version: item.version,
            vulnCount: 0,
            advisoryIds: [],
            topSummary: null,
          });
        }
        continue;
      }

      const data = (await res.json()) as {
        results?: Array<{
          vulns?: Array<{ id?: string; aliases?: string[]; summary?: string }>;
        }>;
      };

      const batchRows = Array.isArray(data.results) ? data.results : [];
      for (let i = 0; i < chunk.length; i++) {
        const pkg = chunk[i]!;
        const row = batchRows[i];
        const vulns = Array.isArray(row?.vulns) ? row.vulns : [];
        const ids: string[] = [];
        let topSummary: string | null = null;

        for (const v of vulns) {
          const preferredCve = Array.isArray(v.aliases)
            ? v.aliases.find((a) => a.startsWith("CVE-"))
            : undefined;
          const id = preferredCve || v.id;
          if (id && !ids.includes(id)) ids.push(id);
          if (!topSummary && typeof v.summary === "string" && v.summary.trim()) {
            topSummary = v.summary.trim();
          }
        }

        results.push({
          ...(pkg.key ? { key: pkg.key } : {}),
          name: pkg.name,
          version: pkg.version,
          vulnCount: vulns.length,
          advisoryIds: ids.slice(0, 8),
          topSummary,
        });
      }
    } catch {
      for (const item of chunk) {
        results.push({
          ...(item.key ? { key: item.key } : {}),
          name: item.name,
          version: item.version,
          vulnCount: 0,
          advisoryIds: [],
          topSummary: null,
        });
      }
    }
  }

  return results;
}

export async function handlePostOsvBatch(request: Request): Promise<Response> {
  try {
    const raw = await request.text();
    if (raw.length > 524_288) {
      return new Response(
        JSON.stringify({ apiVersion: "1.0", error: "Payload exceeds 512 KiB limit." }),
        { status: 413, headers: JSON_HEADERS },
      );
    }

    let body: { packages?: OsvBatchQueryItem[] };
    try {
      body = JSON.parse(raw) as { packages?: OsvBatchQueryItem[] };
    } catch {
      return new Response(JSON.stringify({ apiVersion: "1.0", error: "Invalid JSON body." }), {
        status: 400,
        headers: JSON_HEADERS,
      });
    }

    if (!Array.isArray(body.packages)) {
      return new Response(
        JSON.stringify({ apiVersion: "1.0", error: "`packages` array is required." }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    const results = await queryOsvBatch(body.packages);
    const totalVulns = results.reduce((sum, r) => sum + r.vulnCount, 0);

    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        evaluatedPackages: results.length,
        vulnerablePackages: results.filter((r) => r.vulnCount > 0).length,
        totalAdvisories: totalVulns,
        results,
      }),
      { status: 200, headers: JSON_HEADERS },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        error: "OSV batch lookup failed",
        detail: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers: JSON_HEADERS },
    );
  }
}
