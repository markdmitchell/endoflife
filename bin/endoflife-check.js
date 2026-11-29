#!/usr/bin/env node

/**
 * endoflife-check CLI v1.5.0
 * Enterprise CI/CD Software Lifecycle, Manifest/SBOM & Active Threat Quality Gate
 *
 * Usage:
 *   npx endoflife-check ./package.json --min-days 30
 *   node bin/endoflife-check.js <manifest-or-sbom> [options]
 */

import fs from "node:fs";
import path from "node:path";

const VERSION = "1.5.0";
const args = process.argv.slice(2);

if (args.includes("--version") || args.includes("-v")) {
  console.log(`endoflife-check v${VERSION}`);
  process.exit(0);
}

if (args.includes("--help") || args.includes("-h") || args.length === 0) {
  console.log(`
\x1b[1m\x1b[32mendoflife-check v${VERSION}\x1b[0m: Software Lifecycle & Active Threat Intelligence Gate

\x1b[1mUSAGE:\x1b[0m
  npx endoflife-check <path-to-manifest-or-sbom> [options]

\x1b[1mSUPPORTED FORMATS:\x1b[0m
  • CycloneDX JSON (v1.4, 1.5, 1.6)
  • SPDX JSON (v2.2, 2.3)
  • Aqua Security Trivy JSON & Anchore Syft JSON
  • Node.js package.json (engines + runtime dependencies)
  • Dockerfile / Containerfile (FROM base images & OS tags)
  • Python requirements.txt & Go go.mod

\x1b[1mOPTIONS:\x1b[0m
  --min-days <N>        Fail build if any dependency reaches EOL within N days (default: 30)
  --api-url <url>       Query live endoflife.tech /api/v1/audit endpoint (falls back offline)
  --format <fmt>        Output format: table | json | markdown (default: table)
  --github-summary      Append Markdown gate report to $GITHUB_STEP_SUMMARY
  --allow-eol           Warn only; exit 0 even when EOL components are found
  --allow-approaching   Do not fail build on approaching-EOL components
  --allow-kev           Do not fail build on CISA KEV exploits (only with --allow-eol)
  --version, -v         Print CLI version
  --help, -h            Display this documentation

\x1b[1mEXAMPLES:\x1b[0m
  npx endoflife-check ./package.json --min-days 30
  npx endoflife-check ./Dockerfile --api-url https://endoflife.tech --github-summary
  npx endoflife-check ./bom.json --format json
`);
  process.exit(args.includes("--help") || args.includes("-h") ? 0 : 1);
}

function getFlagValue(flag) {
  const idx = args.indexOf(flag);
  if (idx !== -1 && idx + 1 < args.length) {
    return args[idx + 1];
  }
  return undefined;
}

// Identify positional file path (skip flag values)
const flagsWithValues = new Set(["--format", "--min-days", "--api-url"]);
let filePath = undefined;
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (flagsWithValues.has(arg)) {
    i++;
    continue;
  }
  if (!arg.startsWith("--") && !arg.startsWith("-")) {
    filePath = arg;
    break;
  }
}

const format = (getFlagValue("--format") || "table").toLowerCase();
const minDaysRaw = Number.parseInt(getFlagValue("--min-days") ?? "30", 10);
const minDaysToEol = Number.isNaN(minDaysRaw) ? 30 : Math.max(0, minDaysRaw);
const apiUrl = (getFlagValue("--api-url") || process.env.ENDOFLIFE_API_URL || "").replace(/\/+$/, "");
const allowEol = args.includes("--allow-eol");
const allowApproaching = args.includes("--allow-approaching") || allowEol;
const allowKev = args.includes("--allow-kev") || allowEol;
const writeGithubSummary = args.includes("--github-summary");

if (!filePath) {
  console.error(
    "\x1b[31mError: No manifest or SBOM file path provided.\x1b[0m Run 'npx endoflife-check --help' for usage.",
  );
  process.exit(1);
}

const resolvedPath = path.resolve(process.cwd(), filePath);
if (!fs.existsSync(resolvedPath)) {
  console.error(`\x1b[31mError: File not found at path: ${resolvedPath}\x1b[0m`);
  process.exit(1);
}

let rawContent;
try {
  rawContent = fs.readFileSync(resolvedPath, "utf8");
} catch (err) {
  console.error(`\x1b[31mError reading file: ${err.message}\x1b[0m`);
  process.exit(1);
}

function cleanVersion(raw) {
  return String(raw || "unknown")
    .trim()
    .replace(/^[~^>=<v\s]+/i, "")
    .split(/\s*\|\|\s*/)[0]
    .split(/\s+/)[0]
    .replace(/-(slim|alpine.*|bullseye|bookworm|buster|jammy|noble|jre|jdk).*$/i, "")
    .trim();
}

function parseManifest(text, nameHint) {
  const trimmed = text.trim();
  const lowerHint = nameHint.toLowerCase();

  if (trimmed.startsWith("{")) {
    let data;
    try {
      data = JSON.parse(trimmed);
    } catch (err) {
      console.error(`\x1b[31mError parsing JSON: ${err.message}\x1b[0m`);
      process.exit(1);
    }

    if (data.bomFormat === "CycloneDX" || Array.isArray(data.components)) {
      return {
        detectedFormat: "CycloneDX",
        components: (data.components || [])
          .filter((c) => c && c.name)
          .map((c) => ({ name: String(c.name), version: cleanVersion(c.version) })),
      };
    }

    if (data.spdxVersion || Array.isArray(data.packages)) {
      return {
        detectedFormat: "SPDX",
        components: (data.packages || [])
          .filter((p) => p && p.name)
          .map((p) => ({
            name: String(p.name),
            version: cleanVersion(p.versionInfo || p.version),
          })),
      };
    }

    if (data.SchemaVersion === 2 || Array.isArray(data.Results)) {
      const list = [];
      for (const r of data.Results || []) {
        for (const p of r.Packages || []) {
          if (p && p.Name) {
            list.push({ name: String(p.Name), version: cleanVersion(p.Version) });
          }
        }
      }
      return { detectedFormat: "Trivy", components: list };
    }

    if (Array.isArray(data.artifacts)) {
      return {
        detectedFormat: "Syft",
        components: data.artifacts
          .filter((a) => a && a.name)
          .map((a) => ({ name: String(a.name), version: cleanVersion(a.version) })),
      };
    }

    if (
      lowerHint.endsWith("package.json") ||
      typeof data.dependencies === "object" ||
      typeof data.devDependencies === "object" ||
      typeof data.engines === "object"
    ) {
      const list = [];
      if (data.engines && typeof data.engines.node === "string") {
        list.push({ name: "nodejs", version: cleanVersion(data.engines.node) });
      }
      for (const bucket of [data.dependencies, data.devDependencies]) {
        if (!bucket || typeof bucket !== "object") continue;
        for (const [dep, spec] of Object.entries(bucket)) {
          const v = cleanVersion(spec);
          if (v && /^\d/.test(v)) {
            list.push({ name: dep, version: v });
          }
        }
      }
      return { detectedFormat: "package.json", components: list };
    }
  }

  if (
    lowerHint.includes("dockerfile") ||
    lowerHint.includes("containerfile") ||
    /^FROM\s+[a-z0-9._/-]+/im.test(trimmed)
  ) {
    const list = [];
    for (const line of trimmed.split(/\r?\n/)) {
      const m = line.trim().match(/^FROM\s+(?:--platform=\S+\s+)?([^\s#]+)/i);
      if (!m) continue;
      const spec = m[1].split("@")[0];
      if (spec.toLowerCase() === "scratch") continue;
      const [repo, tag] = spec.split(":");
      if (!repo || !tag || tag === "latest") continue;
      const base = repo.split("/").pop();
      const v = cleanVersion(tag);
      if (v && /^\d/.test(v)) list.push({ name: base, version: v });
      const alp = tag.match(/alpine(\d+\.\d+)/i);
      if (alp) list.push({ name: "alpine", version: alp[1] });
    }
    return { detectedFormat: "Dockerfile", components: list };
  }

  if (lowerHint.endsWith("go.mod") || /^module\s+\S+/m.test(trimmed)) {
    const list = [];
    const gm = trimmed.match(/^go\s+(\d+\.\d+(?:\.\d+)?)/m);
    if (gm) list.push({ name: "go", version: gm[1] });
    return { detectedFormat: "go.mod", components: list };
  }

  const reqList = [];
  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.split("#")[0].trim();
    if (!line || line.startsWith("-")) continue;
    const m = line.match(/^([a-zA-Z0-9._-]+)(?:\[[^\]]+\])?\s*(?:==|~=|>=|<=)\s*([0-9][0-9a-zA-Z._-]*)/);
    if (m) reqList.push({ name: m[1], version: cleanVersion(m[2]) });
  }
  if (reqList.length > 0 || lowerHint.endsWith("requirements.txt")) {
    return { detectedFormat: "requirements.txt", components: reqList };
  }

  console.error("\x1b[31mError: Unrecognized manifest or SBOM format.\x1b[0m");
  process.exit(1);
}

const OFFLINE_RULES = [
  {
    aliases: ["node", "nodejs", "node.js"],
    upgrade: "Node.js 22 LTS",
    cycles: [
      { p: "14", eol: "2023-04-30", kev: false },
      { p: "16", eol: "2023-09-11", kev: false },
      { p: "18", eol: "2025-04-30", kev: true, cve: "CVE-2023-32002", std: "PCI-DSS 4.0 Req 6.3.3" },
      { p: "19", eol: "2023-06-01", kev: false },
      { p: "20", eol: "2026-04-30", kev: false, std: "PCI-DSS 4.0 Req 6.3.3" },
      { p: "21", eol: "2024-06-01", kev: false },
      { p: "22", eol: "2027-04-30", kev: false },
      { p: "24", eol: "2028-04-30", kev: false },
    ],
  },
  {
    aliases: ["python", "python3", "python2"],
    upgrade: "Python 3.12 LTS",
    cycles: [
      { p: "2.", eol: "2020-01-01", kev: true, cve: "CVE-2023-24329", std: "NIST SP 800-53 SA-22" },
      { p: "3.7", eol: "2023-06-27", kev: true, cve: "CVE-2023-24329", std: "NIST SP 800-53 SA-22" },
      { p: "3.8", eol: "2024-10-07", kev: true, cve: "CVE-2023-24329", std: "NIST SP 800-53 SA-22" },
      { p: "3.9", eol: "2025-10-31", kev: false, std: "PCI-DSS 4.0 Req 6.3.3" },
      { p: "3.10", eol: "2026-10-04", kev: false, std: "PCI-DSS 4.0 Req 6.3.3" },
      { p: "3.11", eol: "2027-10-24", kev: false },
      { p: "3.12", eol: "2028-10-02", kev: false },
      { p: "3.13", eol: "2029-10-31", kev: false },
    ],
  },
  {
    aliases: ["openssl", "libssl", "libssl-dev", "libssl1.1"],
    upgrade: "OpenSSL 3.0 / 3.4 LTS",
    cycles: [
      { p: "1.0", eol: "2019-12-31", kev: true, cve: "CVE-2014-0160", std: "PCI-DSS 4.0 Req 6.3.3" },
      { p: "1.1", eol: "2023-09-11", kev: true, cve: "CVE-2014-0160", std: "PCI-DSS 4.0 Req 6.3.3" },
      { p: "3.0", eol: "2026-09-07", kev: false },
      { p: "3.1", eol: "2025-03-14", kev: false },
      { p: "3.4", eol: "2027-10-22", kev: false },
    ],
  },
  {
    aliases: ["php"],
    upgrade: "PHP 8.3",
    cycles: [
      { p: "7.", eol: "2022-11-28", kev: true, cve: "CVE-2024-4577", std: "PCI-DSS 4.0 Req 6.3.3" },
      { p: "8.0", eol: "2023-11-26", kev: true, cve: "CVE-2024-4577", std: "PCI-DSS 4.0 Req 6.3.3" },
      { p: "8.1", eol: "2025-12-31", kev: true, cve: "CVE-2024-4577", std: "PCI-DSS 4.0 Req 6.3.3" },
      { p: "8.2", eol: "2026-12-31", kev: false },
      { p: "8.3", eol: "2027-12-31", kev: false },
    ],
  },
  {
    aliases: ["postgres", "postgresql", "libpq"],
    upgrade: "PostgreSQL 16 / 17",
    cycles: [
      { p: "11", eol: "2023-11-09", kev: false, std: "ISO 27001 A.8.8" },
      { p: "12", eol: "2024-11-21", kev: false, std: "ISO 27001 A.8.8" },
      { p: "13", eol: "2025-11-13", kev: false, std: "ISO 27001 A.8.8" },
      { p: "14", eol: "2026-11-12", kev: false, std: "ISO 27001 A.8.8" },
      { p: "16", eol: "2028-11-09", kev: false },
      { p: "17", eol: "2029-11-08", kev: false },
    ],
  },
  {
    aliases: ["ubuntu"],
    upgrade: "Ubuntu 24.04 LTS",
    cycles: [
      { p: "18.04", eol: "2023-05-31", kev: false },
      { p: "20.04", eol: "2025-05-29", kev: false },
      { p: "22.04", eol: "2027-06-01", kev: false },
      { p: "24.04", eol: "2029-05-31", kev: false },
    ],
  },
  {
    aliases: ["alpine"],
    upgrade: "Alpine 3.22",
    cycles: [
      { p: "3.17", eol: "2024-11-22", kev: false },
      { p: "3.18", eol: "2025-05-09", kev: false },
      { p: "3.19", eol: "2025-11-01", kev: false },
      { p: "3.20", eol: "2026-04-01", kev: false },
      { p: "3.21", eol: "2026-11-01", kev: false },
      { p: "3.22", eol: "2027-05-01", kev: false },
    ],
  },
  {
    aliases: ["go", "golang"],
    upgrade: "Go 1.24",
    cycles: [
      { p: "1.20", eol: "2024-02-06", kev: false },
      { p: "1.21", eol: "2024-08-13", kev: false },
      { p: "1.22", eol: "2025-02-11", kev: false },
      { p: "1.23", eol: "2025-08-12", kev: false },
      { p: "1.24", eol: "2027-02-15", kev: false },
    ],
  },
  {
    aliases: ["django"],
    upgrade: "Django 5.2 LTS",
    cycles: [
      { p: "3.2", eol: "2024-04-01", kev: false },
      { p: "4.1", eol: "2023-12-01", kev: false },
      { p: "4.2", eol: "2026-04-30", kev: false },
      { p: "5.2", eol: "2028-04-30", kev: false },
    ],
  },
  {
    aliases: ["openjdk", "java", "eclipse-temurin", "temurin", "corretto"],
    upgrade: "OpenJDK 21 LTS",
    cycles: [
      { p: "8", eol: "2026-11-30", kev: false },
      { p: "11", eol: "2027-10-31", kev: false },
      { p: "17", eol: "2027-10-31", kev: false },
      { p: "20", eol: "2023-09-19", kev: false },
      { p: "21", eol: "2029-09-30", kev: false },
    ],
  },
];

function matchPrefix(v, p) {
  if (p.endsWith(".")) return v.startsWith(p);
  return v === p || v.startsWith(`${p}.`) || v.startsWith(`${p}-`);
}

function evaluateOffline(components, detectedFormat) {
  const nowMs = Date.now();
  const evaluations = components.map((comp) => {
    const norm = comp.name
      .toLowerCase()
      .trim()
      .replace(/^pkg:[a-z0-9-_.]+\//, "")
      .replace(/^@[a-z0-9-_.]+\//, "");
    const v = comp.version;

    let status = "SUPPORTED";
    let eolDate = "Active";
    let daysToEol = null;
    let hasCisaKev = false;
    let cveId = undefined;
    let complianceImpact = undefined;
    let recommendedUpgrade = "Current";

    const ruleGroup = OFFLINE_RULES.find(
      (g) => g.aliases.includes(norm) || g.aliases.some((a) => norm === a),
    );
    if (ruleGroup) {
      const cycle = ruleGroup.cycles.find((c) => matchPrefix(v, c.p));
      if (cycle) {
        eolDate = cycle.eol;
        const eolMs = new Date(`${cycle.eol}T00:00:00Z`).getTime();
        daysToEol = Math.ceil((eolMs - nowMs) / 86_400_000);
        if (daysToEol < 0) {
          status = "END_OF_LIFE";
        } else if (daysToEol <= Math.max(30, minDaysToEol)) {
          status = "ACTION_NEEDED";
        }
        hasCisaKev = Boolean(cycle.kev);
        cveId = cycle.cve;
        complianceImpact = cycle.std;
        recommendedUpgrade = status === "SUPPORTED" ? "Current" : ruleGroup.upgrade;
      }
    }

    const violatesEol = status === "END_OF_LIFE" && !allowEol;
    const violatesApproaching =
      daysToEol !== null && daysToEol >= 0 && daysToEol <= minDaysToEol && !allowApproaching;
    const violatesKev = hasCisaKev && !allowKev;

    return {
      name: comp.name,
      version: v,
      status,
      eolDate,
      daysToEol,
      hasCisaKev,
      cveId,
      complianceImpact,
      recommendedUpgrade,
      policyViolation: violatesEol || violatesApproaching || violatesKev,
    };
  });

  return { detectedFormat, evaluations };
}

async function run() {
  const { detectedFormat, components } = parseManifest(rawContent, path.basename(resolvedPath));

  if (components.length === 0) {
    console.warn("\x1b[33mWarning: No components could be identified in the provided file.\x1b[0m");
    process.exit(0);
  }

  let evaluations = null;

  // Optional live API evaluation when --api-url or ENDOFLIFE_API_URL is configured
  if (apiUrl) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const res = await fetch(`${apiUrl}/api/v1/audit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manifestContent: rawContent,
          filename: path.basename(resolvedPath),
          policy: {
            minDaysToEol,
            failOnEol: !allowEol,
            failOnApproaching: !allowApproaching,
            failOnKev: !allowKev,
          },
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.components)) {
          evaluations = json.components.map((c) => ({
            name: c.name,
            version: c.version,
            status: c.status === "APPROACHING_EOL" ? "ACTION_NEEDED" : c.status,
            eolDate: c.eolDate || "Active",
            daysToEol: c.daysToEol,
            hasCisaKev: Boolean(c.hasCisaKev),
            cveId: Array.isArray(c.cveIds) ? c.cveIds[0] : undefined,
            complianceImpact: Array.isArray(c.complianceImpacts)
              ? c.complianceImpacts[0]
              : undefined,
            recommendedUpgrade: c.recommendedUpgrade || "Current",
            policyViolation: Boolean(c.policyViolation),
          }));
        }
      }
    } catch {
      // Fallback transparently to offline engine
    }
  }

  if (!evaluations) {
    evaluations = evaluateOffline(components, detectedFormat).evaluations;
  }

  const eolCount = evaluations.filter((e) => e.status === "END_OF_LIFE").length;
  const kevCount = evaluations.filter((e) => e.hasCisaKev).length;
  const actionCount = evaluations.filter((e) => e.status === "ACTION_NEEDED").length;
  const violationCount = evaluations.filter((e) => e.policyViolation).length;
  const hasRawIssues = eolCount > 0 || kevCount > 0 || actionCount > 0;
  const pass = violationCount === 0;

  // Build Markdown summary for --format markdown or --github-summary
  const mdLines = [
    `## ${pass ? "✅ GATE PASSED" : "❌ GATE FAILED"} — endoflife-check Lifecycle Gate`,
    "",
    `- **Manifest:** \`${filePath}\` (\`${detectedFormat}\`, ${evaluations.length} components)`,
    `- **Policy Horizon:** \`--min-days ${minDaysToEol}\``,
    `- **Summary:** **${eolCount}** End-of-Life · **${actionCount}** Approaching EOL · **${kevCount}** CISA KEV`,
    "",
    "| Component | Version | Status | EOL Date | CISA KEV | Upgrade Target |",
    "| :--- | :--- | :--- | :--- | :--- | :--- |",
    ...evaluations.map((r) => {
      const st =
        r.status === "END_OF_LIFE"
          ? "🔴 END OF LIFE"
          : r.status === "ACTION_NEEDED"
            ? `🟡 ACTION NEEDED${r.daysToEol !== null ? ` (${r.daysToEol}d)` : ""}`
            : "🟢 SUPPORTED";
      const kev = r.hasCisaKev ? `🚨 YES (${r.cveId || "Active"})` : "None";
      return `| \`${r.name}\` | \`${r.version}\` | ${st} | ${r.eolDate} | ${kev} | ${r.recommendedUpgrade} |`;
    }),
    "",
  ];
  const markdownText = mdLines.join("\n");

  if (writeGithubSummary && process.env.GITHUB_STEP_SUMMARY) {
    try {
      fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdownText}\n`, "utf8");
    } catch {
      // ignore summary write failure
    }
  }

  if (format === "json") {
    console.log(
      JSON.stringify(
        {
          detectedFormat,
          minDaysToEol,
          totalComponents: evaluations.length,
          summary: {
            endOfLife: eolCount,
            activeCisaKev: kevCount,
            actionNeeded: actionCount,
            supported: evaluations.length - eolCount - actionCount,
          },
          pass,
          components: evaluations,
        },
        null,
        2,
      ),
    );
    process.exit(pass ? 0 : 1);
  }

  if (format === "markdown") {
    console.log(markdownText);
    process.exit(pass ? 0 : 1);
  }

  console.log("\n\x1b[1m=== endoflife-check Fleet Lifecycle & Threat Report ===\x1b[0m\n");
  console.log(`Target Manifest: \x1b[36m${filePath}\x1b[0m (${detectedFormat})`);
  console.log(
    `Components Evaluated: \x1b[1m${evaluations.length}\x1b[0m | Horizon Gate: \x1b[1m${minDaysToEol} days\x1b[0m\n`,
  );

  console.log(
    "COMPONENT".padEnd(28) +
      "VERSION".padEnd(14) +
      "LIFECYCLE STATUS".padEnd(22) +
      "EOL DATE".padEnd(14) +
      "CISA KEV EXPLOIT",
  );
  console.log("-".repeat(97));

  for (const r of evaluations) {
    let statusText = "\x1b[32mSUPPORTED\x1b[0m";
    if (r.status === "END_OF_LIFE") {
      statusText = "\x1b[31m\x1b[1mEND OF LIFE\x1b[0m";
    } else if (r.status === "ACTION_NEEDED") {
      statusText = "\x1b[33mACTION NEEDED\x1b[0m";
    }

    let kevText = "\x1b[90mNone\x1b[0m";
    if (r.hasCisaKev) {
      kevText = `\x1b[31m\x1b[1m🚨 YES (${r.cveId || "Active"})\x1b[0m`;
    }

    console.log(
      r.name.slice(0, 26).padEnd(28) +
        r.version.slice(0, 12).padEnd(14) +
        statusText.padEnd(31) +
        String(r.eolDate).padEnd(14) +
        kevText,
    );
  }

  console.log("\n" + "-".repeat(97));
  console.log(
    `Summary: ${
      eolCount > 0 ? `\x1b[31m\x1b[1m${eolCount} End-of-Life\x1b[0m` : "\x1b[32m0 End-of-Life\x1b[0m"
    } | ${
      kevCount > 0 ? `\x1b[31m\x1b[1m${kevCount} CISA KEV Exploits\x1b[0m` : "\x1b[32m0 CISA KEV\x1b[0m"
    } | ${actionCount} Approaching/Action Needed\n`,
  );

  if (!pass) {
    console.error(
      `\x1b[31m\x1b[1m[GATE FAILED]\x1b[0m ${violationCount} component(s) violated software lifecycle or CISA KEV policy (min-days: ${minDaysToEol}).`,
    );
    console.error("Upgrade unsupported components or pass --allow-eol to bypass.\n");
    process.exit(1);
  } else if (hasRawIssues && allowEol) {
    console.log(
      "\x1b[33m[GATE PASSED WITH WARNINGS]\x1b[0m --allow-eol flag specified. Build continuing.\n",
    );
    process.exit(0);
  } else {
    console.log(
      "\x1b[32m\x1b[1m[GATE PASSED]\x1b[0m All components meet enterprise software support requirements.\n",
    );
    process.exit(0);
  }
}

run();
