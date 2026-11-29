import { describe, expect, it } from "vitest";
import { computePortfolioRollup } from "@/components/portfolio-overview";
import { generateExecutiveAuditHtml } from "@/lib/audit-pdf";
import { PRESET_FLEETS } from "@/lib/fleets";
import { generateFleetIcalCalendar } from "@/lib/ical-export";

describe("Workstream 4 & 5: Portfolio Rollup, iCal (.ics) Export & Verified Waivers", () => {
  it("computes cross-fleet portfolio rollup, bottleneck runtimes, and ESU bridge exposure", () => {
    const rollup = computePortfolioRollup(PRESET_FLEETS, {});
    expect(rollup.activeFleets.length).toBeGreaterThanOrEqual(2);
    expect(rollup.totalWorkloads).toBeGreaterThan(5);
    expect(["A", "B", "C", "D", "F"]).toContain(rollup.overallGrade);
    expect(rollup.quarters).toHaveLength(5);
    expect(rollup.bottlenecks.length).toBeGreaterThan(0);
  });

  it("exports valid RFC 5545 iCalendar (.ics) with EOL cutoffs, waiver expiries, and VALARM triggers", () => {
    const sampleFleet = PRESET_FLEETS[0]!;
    const envWithWaiver = {
      ...sampleFleet.environments[0]!,
      eol_date: "2027-04-30",
      riskAccepted: {
        approvedBy: "ciso@enterprise.example",
        isVerifiedIdentity: true,
        expiresAt: "2027-03-15",
        compensatingControl: "Private VPC + WAF virtual patch",
        acceptedAt: "2026-11-29",
      },
    };

    const ics = generateFleetIcalCalendar("Core Payments Fleet", [envWithWaiver]);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("VERSION:2.0");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270430");
    expect(ics).toContain("DTSTART;VALUE=DATE:20270315");
    expect(ics).toContain("TRIGGER:-P30D");
    expect(ics).toContain("TRIGGER:-P7D");
    expect(ics).toContain("END:VCALENDAR");
  });

  it("renders SBOM Scope Coverage disclosure and distinguishes JWT Verified vs Demo waivers in Audit PDF HTML", () => {
    const sampleEnv = {
      ...PRESET_FLEETS[0]!.environments[0]!,
      riskAccepted: {
        approvedBy: "Demo Reviewer (Demo Session - Unverified)",
        isVerifiedIdentity: false,
        expiresAt: "2027-06-30",
        compensatingControl: "Network isolation",
        acceptedAt: "2026-11-29",
      },
    };

    const html = generateExecutiveAuditHtml(
      "Core Payments Fleet",
      [sampleEnv],
      {},
      {
        sbomScope: {
          totalComponentsFound: 142,
          matchedCount: 8,
          unmatchedCount: 134,
        },
      },
    );

    expect(html).toContain("SBOM Scope Coverage Disclosure:");
    expect(html).toContain("134");
    expect(html).toContain("Demo / Unverified");
  });
});
