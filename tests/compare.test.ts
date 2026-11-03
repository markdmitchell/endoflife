import { describe, expect, it, beforeEach } from "vitest";
import {
  COMPARISON_CATEGORIES,
  getComparisonCategory,
  findComparisonCategoryForProduct,
  type ComparisonCategory,
} from "@/data/comparisons";
import {
  updateFleetAssetTarget,
  applyFleetTargetOverrides,
  loadTargetOverrides,
  PRESET_FLEETS,
} from "@/lib/fleets";
import { actionKey } from "@/lib/action-tracking";

// Mock localStorage for node environment
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(globalThis, "window", {
  value: { localStorage: localStorageMock },
  writable: true,
});

describe("Side-by-Side Vendor Support Matrices Data", () => {
  beforeEach(() => {
    localStorageMock.clear();
  });
  it("contains all core enterprise comparison categories", () => {
    const categoryIds = COMPARISON_CATEGORIES.map((c) => c.id);
    expect(categoryIds).toContain("openjdk");
    expect(categoryIds).toContain("containers");
    expect(categoryIds).toContain("enterprise-linux");
    expect(categoryIds).toContain("python-runtimes");
    expect(categoryIds).toContain("cloud-databases");
    expect(COMPARISON_CATEGORIES.length).toBeGreaterThanOrEqual(5);
  });

  it("retrieves category by ID with getComparisonCategory", () => {
    const openjdk = getComparisonCategory("openjdk");
    expect(openjdk).toBeDefined();
    expect(openjdk?.title).toContain("OpenJDK");

    const invalid = getComparisonCategory("non-existent-category");
    expect(invalid).toBeUndefined();
  });

  it("maps product platforms to comparison categories correctly", () => {
    expect(findComparisonCategoryForProduct("OpenJDK")?.id).toBe("openjdk");
    expect(findComparisonCategoryForProduct("Adoptium Temurin")?.id).toBe("openjdk");
    expect(findComparisonCategoryForProduct("Ubuntu")?.id).toBe("enterprise-linux");
    expect(findComparisonCategoryForProduct("Alpine Linux")?.id).toBe("containers");
    expect(findComparisonCategoryForProduct("Python 3.10")?.id).toBe("python-runtimes");
    expect(findComparisonCategoryForProduct("PostgreSQL")?.id).toBe("cloud-databases");
    expect(findComparisonCategoryForProduct("UnknownPlatform123")).toBeUndefined();
  });

  it("validates OpenJDK distributions have TCK compliance, patch SLAs, and supported cycles", () => {
    const openjdk = getComparisonCategory("openjdk");
    expect(openjdk).toBeDefined();
    expect(openjdk!.vendors.length).toBeGreaterThanOrEqual(4);

    const temurin = openjdk!.vendors.find((v) => v.id === "temurin");
    const corretto = openjdk!.vendors.find((v) => v.id === "corretto");
    const zulu = openjdk!.vendors.find((v) => v.id === "zulu");

    expect(temurin?.tckCertified).toBe(true);
    expect(temurin?.license).toContain("GPLv2");
    expect(temurin?.pricingModel).toBe("Free & Open Source");

    expect(corretto?.badge).toBe("Best for AWS");
    expect(corretto?.pricingModel).toBe("Free for Commercial Use");

    expect(zulu?.badge).toBe("Longest Horizon");
    expect(zulu?.extendedSupportHorizon).toContain("2030");
  });

  it("validates container base distros compare musl vs glibc and image sizes", () => {
    const containers = getComparisonCategory("containers");
    expect(containers).toBeDefined();

    const alpine = containers!.vendors.find((v) => v.id === "alpine-linux");
    const ubuntu = containers!.vendors.find((v) => v.id === "ubuntu-lts");
    const chainguard = containers!.vendors.find((v) => v.id === "chainguard");

    expect(alpine?.compatibilityNotes).toContain("musl");
    expect(ubuntu?.compatibilityNotes).toContain("glibc");
    expect(chainguard?.badge).toBe("Zero-CVE Guarantee");
  });

  it("ensures every vendor has required decision criteria and valid release dates", () => {
    for (const cat of COMPARISON_CATEGORIES) {
      for (const vendor of cat.vendors) {
        expect(vendor.name.length).toBeGreaterThan(0);
        expect(vendor.vendor.length).toBeGreaterThan(0);
        expect(vendor.license.length).toBeGreaterThan(0);
        expect(vendor.standardSupportWindow.length).toBeGreaterThan(0);
        expect(vendor.zeroDayPatchSla.length).toBeGreaterThan(0);
        expect(vendor.architectures.length).toBeGreaterThan(0);
        expect(vendor.keyStrengths.length).toBeGreaterThan(0);
        expect(vendor.keyTradeoffs.length).toBeGreaterThan(0);
        expect(vendor.bestFitUseCase.length).toBeGreaterThan(0);
        expect(vendor.vendorUrl).toMatch(/^https:\/\//);

        // Validate cycle dates
        for (const cycle of vendor.supportedVersions) {
          expect(cycle.version.length).toBeGreaterThan(0);
          expect(["active", "approaching_eol", "extended", "end_of_life"]).toContain(
            cycle.lifecycleStatus,
          );
          expect(cycle.eolDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          if (cycle.extendedUntil) {
            expect(cycle.extendedUntil).toMatch(/^\d{4}-\d{2}-\d{2}$/);
          }
        }
      }
    }
  });

  it("updates fleet asset target and persists Planned status in migration workflow", () => {
    const sampleEnv = PRESET_FLEETS[0]!.environments[0]!;
    const targetUpgrade = "Python 3.13 LTS (Temurin Compatible)";

    // Apply target update
    updateFleetAssetTarget(
      PRESET_FLEETS[0]!.name,
      sampleEnv.deployment_env,
      sampleEnv.platform,
      sampleEnv.version,
      targetUpgrade,
    );

    // Verify overrides loaded
    const overrides = loadTargetOverrides();
    const key = actionKey(sampleEnv);
    expect(overrides[key]).toBeDefined();
    expect(overrides[key]?.target_upgrade_path).toBe(targetUpgrade);
    expect(overrides[key]?.migration_status).toBe("Migration Planned");

    // Verify applying overrides to environments
    const updated = applyFleetTargetOverrides([sampleEnv]);
    expect(updated[0]?.target_upgrade_path).toBe(targetUpgrade);
    expect(updated[0]?.migration_status).toBe("Migration Planned");
  });
});
