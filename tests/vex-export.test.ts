import { describe, expect, it } from "vitest";
import { generateCycloneDxVex, generateAuditMarkdownReport } from "@/lib/vex-export";
import { actionKey } from "@/lib/action-tracking";
import type { SbomParsedEnvironment } from "@/lib/sbom";

const mockEnvironments: SbomParsedEnvironment[] = [
  {
    id: "env-test-1",
    platform: "Node.js",
    version: "18",
    deployment_env: "Frontend Gateway Cluster",
    eol_date: "2025-04-30",
    lifecycle_phase: "End of Life",
    days_to_eol: -500,
    risk_level: "CRITICAL (EOL)",
    target_upgrade_path: "Node.js 22 LTS",
    migration_status: "Migration Planned",
    business_owner: "Edge Web Core",
    sourceType: "CycloneDX",
    threatIntel: {
      hasCisaKev: true,
      highestCvss: 9.8,
      topCves: [
        {
          cveId: "CVE-2023-44487",
          summary: "HTTP/2 Rapid Reset Exploit",
          severity: "CRITICAL",
          cvssScore: 9.8,
          isCisaKev: true,
        },
      ],
      complianceImpacts: [
        {
          standard: "PCI-DSS 4.0",
          requirement: "6.3.2",
          status: "NON_COMPLIANT",
          description: "EOL",
        },
      ],
      recommendedUpgrade: {
        product: "Node.js",
        targetVersion: "Node.js 22 LTS",
        isLts: true,
        releaseDate: "2024-04-23",
        eolDate: "2027-04-30",
      },
    },
  },
  {
    id: "env-test-2",
    platform: "Python",
    version: "3.12",
    deployment_env: "Analytics Runner",
    eol_date: "2028-10-02",
    lifecycle_phase: "Active Support",
    days_to_eol: 700,
    risk_level: "LOW",
    target_upgrade_path: "Stay on Python 3.12",
    migration_status: "No Action Needed",
    business_owner: "Data Eng",
    sourceType: "CSV",
    threatIntel: {
      hasCisaKev: false,
      highestCvss: 5.3,
      topCves: [],
      complianceImpacts: [],
      recommendedUpgrade: {
        product: "Python",
        targetVersion: "Stay on Python 3.12",
        isLts: true,
        releaseDate: "2023-10-02",
        eolDate: "2028-10-02",
      },
    },
  },
  {
    id: "env-test-3",
    platform: "OpenSSL",
    version: "1.1.1",
    deployment_env: "Legacy Ingress",
    eol_date: "2023-09-11",
    lifecycle_phase: "End of Life",
    days_to_eol: -1100,
    risk_level: "CRITICAL (EOL)",
    target_upgrade_path: "OpenSSL 3.0 LTS",
    migration_status: "Migration Planned",
    business_owner: "NetOps",
    sourceType: "CycloneDX",
    riskAccepted: {
      approvedBy: "CISO Review Board",
      expiresAt: "2027-06-30",
      compensatingControl: "WAF rate limit and isolated ingress VPC",
      acceptedAt: "2026-09-01T00:00:00Z",
    },
    threatIntel: {
      hasCisaKev: true,
      highestCvss: 9.8,
      topCves: [
        {
          cveId: "CVE-2022-3602",
          summary: "X.509 Email Address Buffer Overflow",
          severity: "CRITICAL",
          cvssScore: 9.8,
          isCisaKev: true,
        },
      ],
      complianceImpacts: [],
      recommendedUpgrade: {
        product: "OpenSSL",
        targetVersion: "OpenSSL 3.0 LTS",
        isLts: true,
        releaseDate: "2021-09-07",
        eolDate: "2026-09-07",
      },
    },
  },
];

describe("CycloneDX 1.5 VEX Generation", () => {
  it("generates a valid CycloneDX 1.5 document structure", () => {
    const vex = generateCycloneDxVex("Production AWS Core", mockEnvironments);

    expect(vex.bomFormat).toBe("CycloneDX");
    expect(vex.specVersion).toBe("1.5");
    expect(vex.version).toBe(1);
    expect(vex.serialNumber).toMatch(/^urn:uuid:/);
    expect(vex.metadata.component.name).toBe("Fleet: Production AWS Core");
    expect(vex.components).toHaveLength(3);
    expect(vex.vulnerabilities.length).toBeGreaterThanOrEqual(2);
  });

  it("maps component types accurately according to platform category", () => {
    const vex = generateCycloneDxVex("Production Fleet", mockEnvironments);
    const nodeComp = vex.components.find((c) => c.name === "Node.js");
    expect(nodeComp?.type).toBe("framework");
    expect(nodeComp?.version).toBe("18");
  });

  it("maps exploitability status correctly for unaddressed, waivered, and resolved items", () => {
    // 1. Default (unresolved) -> exploitable
    const vexDefault = generateCycloneDxVex("Fleet", mockEnvironments);
    const cve44487 = vexDefault.vulnerabilities.find((v) => v.id === "CVE-2023-44487");
    expect(cve44487?.analysis.state).toBe("exploitable");

    // 2. Waivered -> false_positive with code_not_reachable justification
    const cve3602 = vexDefault.vulnerabilities.find((v) => v.id === "CVE-2022-3602");
    expect(cve3602?.analysis.state).toBe("false_positive");
    expect(cve3602?.analysis.justification).toBe("code_not_reachable");
    expect(cve3602?.analysis.detail).toContain("WAF rate limit");

    // 3. User action status resolved -> resolved
    const key = actionKey(mockEnvironments[0]!);
    const records = {
      [key]: { status: "Remediated" as const, updatedAt: "2026-11-02T00:00:00Z" },
    };
    const vexResolved = generateCycloneDxVex("Fleet", mockEnvironments, records);
    const resolvedCve = vexResolved.vulnerabilities.find((v) => v.id === "CVE-2023-44487");
    expect(resolvedCve?.analysis.state).toBe("resolved");
    expect(resolvedCve?.analysis.response).toContain("update");
  });
});

describe("Executive Markdown Audit Brief Generation", () => {
  it("generates markdown summary with executive metrics and PCI-DSS compliance", () => {
    const report = generateAuditMarkdownReport("Production AWS Core", mockEnvironments);

    expect(report).toContain("# Executive Software Supply Chain & EOL Audit Report");
    expect(report).toContain("Production AWS Core");
    expect(report).toContain("PCI-DSS 4.0 Requirement 6.3.2");
    expect(report).toContain("Frontend Gateway Cluster");
    expect(report).toContain("Formal Risk Acceptance Register");
    expect(report).toContain("CISO Review Board");
    expect(report).toContain("WAF rate limit and isolated ingress VPC");
  });
});
