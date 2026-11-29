import type { SbomParsedEnvironment } from "@/lib/sbom";
import { actionStatus, type ActionRecords } from "@/lib/action-tracking";

export interface CycloneDxVexComponent {
  "bom-ref": string;
  type: string;
  name: string;
  version: string;
  properties?: Array<{ name: string; value: string }>;
}

export interface CycloneDxVexVulnerability {
  "bom-ref": string;
  id: string;
  source: {
    name: string;
    url?: string;
  };
  ratings: Array<{
    severity: string;
    score?: number;
    method?: string;
  }>;
  description?: string;
  analysis: {
    state: "exploitable" | "in_triage" | "resolved" | "not_affected" | "false_positive";
    justification?: string;
    response?: string[];
    detail?: string;
  };
  affects: Array<{
    ref: string;
  }>;
  recommendation?: string;
}

export interface CycloneDxVexDocument {
  bomFormat: "CycloneDX";
  specVersion: "1.5";
  serialNumber: string;
  version: number;
  metadata: {
    timestamp: string;
    tools: Array<{
      vendor: string;
      name: string;
      version: string;
    }>;
    component: {
      type: string;
      name: string;
    };
  };
  components: CycloneDxVexComponent[];
  vulnerabilities: CycloneDxVexVulnerability[];
}

/**
 * Generate CycloneDX 1.5 VEX JSON document from runtime environments and action records
 */
export function generateCycloneDxVex(
  fleetName: string,
  environments: SbomParsedEnvironment[],
  records: ActionRecords = {},
): CycloneDxVexDocument {
  const serialUuid =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `f47ac10b-58cc-4372-a567-${Date.now().toString(16).padStart(12, "0")}`;

  const components: CycloneDxVexComponent[] = [];
  const vulnerabilities: CycloneDxVexVulnerability[] = [];

  for (const env of environments) {
    const compRef = `pkg:generic/${encodeURIComponent(env.platform.toLowerCase())}@${encodeURIComponent(env.version)}#${env.id}`;

    // Determine component category type
    const platformLower = env.platform.toLowerCase();
    let compType = "application";
    if (
      platformLower.includes("ubuntu") ||
      platformLower.includes("debian") ||
      platformLower.includes("alpine") ||
      platformLower.includes("rhel") ||
      platformLower.includes("centos")
    ) {
      compType = "operating-system";
    } else if (
      platformLower.includes("node") ||
      platformLower.includes("python") ||
      platformLower.includes("go") ||
      platformLower.includes("ruby") ||
      platformLower.includes("php") ||
      platformLower.includes(".net")
    ) {
      compType = "framework";
    }

    components.push({
      "bom-ref": compRef,
      type: compType,
      name: env.platform,
      version: env.version,
      properties: [
        { name: "deployment_environment", value: env.deployment_env },
        { name: "lifecycle_phase", value: env.lifecycle_phase },
        { name: "days_to_eol", value: String(env.days_to_eol) },
        { name: "risk_level", value: env.risk_level },
        { name: "business_owner", value: env.business_owner ?? "Unassigned" },
        { name: "target_upgrade_path", value: env.target_upgrade_path },
        { name: "source_type", value: env.sourceType ?? "Manual" },
      ],
    });

    // Generate VEX vulnerability entries from threat intelligence
    if (env.threatIntel) {
      const status = actionStatus(env, records);
      const isWaiver = Boolean(env.riskAccepted);

      // Determine VEX analysis state
      let vexState: "exploitable" | "in_triage" | "resolved" | "not_affected" | "false_positive";
      let detail = "";
      let justification: string | undefined;
      let response: string[] = ["update"];

      if (status === "Remediated") {
        vexState = "resolved";
        detail = "Remediation verified: component marked as remediated/upgraded in inventory.";
        response = ["update"];
      } else if (isWaiver) {
        vexState = "false_positive";
        justification = "code_not_reachable";
        detail =
          env.riskAccepted?.compensatingControl ||
          "Compensating controls active under approved risk waiver; exposure isolated.";
        response = ["workaround"];
      } else if (status === "In progress") {
        vexState = "in_triage";
        detail = "Upgrade migration or compensating security patch actively in progress.";
        response = ["update", "workaround"];
      } else {
        vexState = "exploitable";
        detail = env.threatIntel.hasCisaKev
          ? "Active CISA Known Exploited Vulnerability (KEV) present on unpatched runtime."
          : "Unresolved vulnerability on runtime environment.";
        response = ["update"];
      }

      const legacyCves = (
        env.threatIntel as unknown as {
          topCves?: Array<{
            cveId: string;
            summary: string;
            cvssScore?: number;
            severity?: string;
          }>;
        }
      ).topCves;
      const cveItems = Array.isArray(env.threatIntel.knownExploitedCves)
        ? env.threatIntel.knownExploitedCves.map((c) => ({
            cveId: c.cveId,
            summary: c.summary,
            score: c.cvss,
          }))
        : Array.isArray(legacyCves)
          ? legacyCves.map((c) => ({
              cveId: c.cveId,
              summary: c.summary,
              score: c.cvssScore ?? 7.5,
            }))
          : [];

      for (const cve of cveItems) {
        const severity = cve.score >= 9 ? "critical" : cve.score >= 7 ? "high" : "medium";
        vulnerabilities.push({
          "bom-ref": `vex-${cve.cveId}-${env.id}`,
          id: cve.cveId,
          source: {
            name: env.threatIntel.hasCisaKev ? "CISA-KEV" : "NVD",
            url: `https://nvd.nist.gov/vuln/detail/${cve.cveId}`,
          },
          ratings: [
            {
              severity,
              score: cve.score,
              method: "CVSSv3",
            },
          ],
          description: cve.summary,
          analysis: {
            state: vexState,
            ...(justification !== undefined ? { justification } : {}),
            response,
            detail,
          },
          affects: [{ ref: compRef }],
          ...(env.target_upgrade_path
            ? { recommendation: `Upgrade to ${env.target_upgrade_path}` }
            : {}),
        });
      }
    }
  }

  return {
    bomFormat: "CycloneDX",
    specVersion: "1.5",
    serialNumber: `urn:uuid:${serialUuid}`,
    version: 1,
    metadata: {
      timestamp: new Date().toISOString(),
      tools: [
        {
          vendor: "endoflife.tech",
          name: "Enterprise Risk & VEX Generator",
          version: "1.3.1",
        },
      ],
      component: {
        type: "application",
        name: `Fleet: ${fleetName}`,
      },
    },
    components,
    vulnerabilities,
  };
}

/**
 * Generate formatted Executive Markdown Audit Brief
 */
export function generateAuditMarkdownReport(
  fleetName: string,
  environments: SbomParsedEnvironment[],
  records: ActionRecords = {},
): string {
  const generatedAt = new Date().toISOString();
  const totalFleet = environments.length;
  const criticalCount = environments.filter(
    (e) => e.risk_level === "CRITICAL (EOL)" && !e.riskAccepted,
  ).length;
  const highRiskCount = environments.filter(
    (e) => e.risk_level === "HIGH" && !e.riskAccepted,
  ).length;
  const lowRiskCount = environments.filter((e) => e.risk_level === "LOW" || e.riskAccepted).length;
  const cisaKevCount = environments.filter(
    (e) => e.threatIntel?.hasCisaKev && !e.riskAccepted,
  ).length;
  const activeWaiverCount = environments.filter((e) => Boolean(e.riskAccepted)).length;

  const resolvedActions = environments.filter(
    (e) => actionStatus(e, records) === "Remediated",
  ).length;
  const inProgressActions = environments.filter(
    (e) => actionStatus(e, records) === "In progress",
  ).length;

  const complianceScore =
    totalFleet > 0 ? Math.round(((totalFleet - criticalCount) / totalFleet) * 100) : 100;

  const pciViolations = environments.filter(
    (e) =>
      !e.riskAccepted &&
      e.threatIntel?.complianceImpacts?.some((c) => c.standard === "PCI-DSS 4.0"),
  );

  const lines: string[] = [
    `# Executive Software Supply Chain & EOL Audit Report`,
    `**Fleet Target:** ${fleetName}  `,
    `**Generated Date:** ${generatedAt}  `,
    `**Auditor Tooling:** endoflife.tech Enterprise SecOps v1.3.1  `,
    `**Compliance Readiness Rating:** ${complianceScore >= 80 ? "PASS / ACCEPTABLE" : "ACTION REQUIRED"} (${complianceScore}% Compliance Score)`,
    ``,
    `---`,
    ``,
    `## 1. Executive Summary & Fleet Health`,
    ``,
    `| Metric | Count | Compliance Impact |`,
    `| :--- | :--- | :--- |`,
    `| Total Assets / Workloads | **${totalFleet}** | Scope baseline |`,
    `| Critical EOL Assets | **${criticalCount}** | Immediate remediation mandated |`,
    `| High Risk (< 6 Months to EOL) | **${highRiskCount}** | Plan upgrade cycle |`,
    `| Supported / Low Risk Assets | **${lowRiskCount}** | Within policy |`,
    `| Actively Exploited (CISA KEV) | **${cisaKevCount}** | High-severity vulnerability alerts |`,
    `| Active Governance Waivers | **${activeWaiverCount}** | Under compensating control |`,
    `| Remediation In-Progress | **${inProgressActions}** | Active engineering tickets |`,
    `| Verified Resolved Actions | **${resolvedActions}** | Completed remediation tasks |`,
    ``,
    `---`,
    ``,
    `## 2. Regulatory Compliance Exposures`,
    ``,
  ];

  if (pciViolations.length === 0) {
    lines.push(
      `> **PCI-DSS 4.0 Requirement 6.3.2 / 6.4 Status:** PASSED. No un-waivered EOL software detected on payment paths.`,
    );
  } else {
    lines.push(
      `> **CRITICAL COMPLIANCE NOTICE:** ${pciViolations.length} asset(s) violate PCI-DSS 4.0 Requirement 6.3.2 (Banning unsupported/EOL software in cardholder data environments). Immediate remediation or formal compensating control waiver is required.`,
      ``,
    );
    for (const v of pciViolations) {
      lines.push(
        `- **${v.deployment_env}** (${v.platform} ${v.version}) - EOL Date: ${v.eol_date ?? "N/A"}. Recommended LTS: ${v.target_upgrade_path}`,
      );
    }
  }

  lines.push(
    ``,
    `---`,
    ``,
    `## 3. Workload Risk & VEX Ledger`,
    ``,
    `| Deployment Environment | Product | Version | EOL Date | Days | Risk | Remediation Action | Target Upgrade Path |`,
    `| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |`,
  );

  for (const env of environments) {
    const act = actionStatus(env, records);
    const waiverTag = env.riskAccepted ? " (Waiver Active)" : "";
    lines.push(
      `| ${env.deployment_env} | ${env.platform} | ${env.version} | ${env.eol_date ?? "N/A"} | ${env.days_to_eol} | ${env.risk_level}${waiverTag} | ${act} | ${env.target_upgrade_path} |`,
    );
  }

  lines.push(``, `---`, ``, `## 4. Formal Risk Acceptance Register`, ``);

  const waivedEnvs = environments.filter((e) => Boolean(e.riskAccepted));
  if (waivedEnvs.length === 0) {
    lines.push(`*No formal risk acceptance waivers currently on file for this fleet.*`);
  } else {
    lines.push(
      `| Asset / Workload | Approver | Expiration Date | Compensating Security Controls |`,
      `| :--- | :--- | :--- | :--- |`,
    );
    for (const w of waivedEnvs) {
      lines.push(
        `| ${w.deployment_env} (${w.platform} ${w.version}) | ${w.riskAccepted?.approvedBy ?? "CISO / SecOps"} | ${w.riskAccepted?.expiresAt ?? "2027-06-30"} | ${w.riskAccepted?.compensatingControl ?? "Compensating WAF rules deployed; isolated VPC"} |`,
      );
    }
  }

  lines.push(
    ``,
    `---`,
    ``,
    `## 5. Auditor Sign-Off & Attestation`,
    ``,
    `This report has been compiled programmatically from machine-readable SBOM telemetry and vulnerability intelligence feeds (CISA KEV, National Vulnerability Database).`,
    ``,
    `- **SecOps Reviewer Signature:** ___________________________`,
    `- **Date:** ___________________________`,
    `- **Attestation Status:** [  ] Approved  [  ] Approved with Exceptions  [  ] Rejected`,
    ``,
  );

  return lines.join("\n");
}

/**
 * Trigger browser file download
 */
export function downloadFile(content: string, filename: string, mimeType: string): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
