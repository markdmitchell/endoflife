import { describe, expect, it } from "vitest";
import {
  calculateFleetRiskGrade,
  computeAuditAttestationId,
  generateExecutiveAuditHtml,
  printOrSaveAuditPdf,
} from "@/lib/audit-pdf";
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
      },
    },
  },
  {
    id: "env-test-3",
    platform: "Ubuntu",
    version: "20.04",
    deployment_env: "Core Workers",
    eol_date: "2025-04-02",
    lifecycle_phase: "End of Life",
    days_to_eol: -500,
    risk_level: "CRITICAL (EOL)",
    target_upgrade_path: "Ubuntu 24.04 LTS",
    migration_status: "Migration Planned",
    business_owner: "Cloud Platform",
    sourceType: "SPDX",
    riskAccepted: {
      approvedBy: "CISO Office",
      expiresAt: "2027-06-30",
      compensatingControl: "Private isolated VPC; strict firewall ingress rules.",
    },
  },
];

describe("Executive PDF Audit Brief Engine", () => {
  it("calculates clean baseline Grade A for empty fleets", () => {
    const summary = calculateFleetRiskGrade([]);
    expect(summary.grade).toBe("A");
    expect(summary.complianceScore).toBe(100);
    expect(summary.totalAssets).toBe(0);
    expect(summary.cisaKevCount).toBe(0);
  });

  it("calculates fleet risk grade and urgency breakdown correctly", () => {
    const summary = calculateFleetRiskGrade(mockEnvironments);
    expect(summary.totalAssets).toBe(3);
    expect(summary.cisaKevCount).toBe(1); // env-test-1
    expect(summary.activeWaivers).toBe(1); // env-test-3
    expect(summary.criticalEol).toBe(1); // env-test-1 (env-test-3 is waivered)

    // With 1 active un-waivered CISA KEV, grade is D
    expect(summary.grade).toBe("D");
    expect(summary.title).toContain("Elevated Exposure");

    // Breakdown checks
    expect(summary.breakdown.pastEol).toBe(2);
    expect(summary.breakdown.healthy).toBe(1);
  });

  it("grades healthy fleets with zero KEVs and active support as Grade A or B", () => {
    const healthyFleet: SbomParsedEnvironment[] = [
      mockEnvironments[1]!, // Python 3.12 (days_to_eol: 700)
      {
        ...mockEnvironments[1]!,
        id: "env-healthy-2",
        platform: "Java",
        version: "21",
        eol_date: "2031-09-30",
        days_to_eol: 1800,
      },
    ];
    const summary = calculateFleetRiskGrade(healthyFleet);
    expect(summary.grade).toBe("A");
    expect(summary.complianceScore).toBe(100);
  });

  it("generates branded, print-optimized executive audit HTML", () => {
    const html = generateExecutiveAuditHtml("Production AWS Fleet", mockEnvironments);

    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("Enterprise Supply Chain &amp; Lifecycle Governance");
    expect(html).toContain("Production AWS Fleet");
    expect(html).toContain("Fleet Compliance Score");
    expect(html).toContain("PCI-DSS 4.0");
    expect(html).toContain("NIST SP 800-53");
    expect(html).toContain("ISO/IEC 27001");
    expect(html).toContain("Official Auditor Sign-Off &amp; Remediation Attestation");
    expect(html).toContain("Lead SecOps / Compliance Auditor Signature");
    expect(html).toContain("VP Engineering / CISO Approval");

    // Contains risk grade stamp and deterministic attestation ID
    expect(html).toContain("grade-stamp");
    expect(html).toContain("D");
    expect(html).toContain(computeAuditAttestationId("Production AWS Fleet", mockEnvironments));
  });

  it("flags expired risk waivers clearly in the printed brief", () => {
    const expiredFleet: SbomParsedEnvironment[] = [
      {
        ...mockEnvironments[2]!,
        riskAccepted: {
          approvedBy: "SecOps",
          expiresAt: "2024-01-01",
          compensatingControl: "WAF",
          acceptedAt: "2023-06-01",
        },
      },
    ];
    const html = generateExecutiveAuditHtml("Expired Waiver Fleet", expiredFleet);
    expect(html).toContain("EXPIRED");
  });

  it("handles printOrSaveAuditPdf in node/window environment safely", () => {
    expect(() => {
      printOrSaveAuditPdf("Test Fleet", mockEnvironments);
    }).not.toThrow();
  });
});
