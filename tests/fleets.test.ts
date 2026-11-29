import { describe, expect, it, beforeEach } from "vitest";
import {
  PRESET_FLEETS,
  loadLocalFleets,
  recomputeEnvironmentTimeline,
  saveFleetLocally,
  deleteFleetLocally,
  type FleetInventory,
} from "@/lib/fleets";

// Mock localStorage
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

describe("Multi-Fleet Inventories Engine", () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  it("contains preset fleets for AWS Production, Staging K8s, and On-Premises Core", () => {
    expect(PRESET_FLEETS.length).toBeGreaterThanOrEqual(3);
    const prodAws = PRESET_FLEETS.find((f) => f.id === "fleet-prod-aws");
    const stgK8s = PRESET_FLEETS.find((f) => f.id === "fleet-staging-k8s");
    const onPrem = PRESET_FLEETS.find((f) => f.id === "fleet-onprem-core");

    expect(prodAws).toBeDefined();
    expect(prodAws?.environments.length).toBe(8);
    expect(stgK8s).toBeDefined();
    expect(stgK8s?.environments.length).toBe(5);
    expect(onPrem).toBeDefined();
    expect(onPrem?.environments.length).toBe(5);
  });

  it("saves and retrieves custom fleets from storage", () => {
    expect(loadLocalFleets()).toEqual([]);

    const customFleet: FleetInventory = {
      id: "fleet-custom-payments",
      name: "Payment Gateway Core",
      description: "Dedicated PCI-DSS enclave",
      sourceType: "CycloneDX",
      isSample: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      environments: [
        {
          id: "env-pci-1",
          platform: "Node.js",
          version: "20",
          deployment_env: "Payment Ingress",
          eol_date: "2026-04-30",
          lifecycle_phase: "End of Life",
          days_to_eol: -150,
          risk_level: "CRITICAL (EOL)",
          target_upgrade_path: "Node.js 22 LTS",
          migration_status: "Migration Planned",
          business_owner: "PCI Team",
          sourceType: "CycloneDX",
          threatIntel: {
            hasCisaKev: true,
            highestCvss: 9.8,
            topCves: [],
            complianceImpacts: [],
            recommendedUpgrade: {
              product: "Node.js",
              targetVersion: "Node.js 22 LTS",
              isLts: true,
              releaseDate: "2024-04-23",
              eolDate: "2027-04-30",
            },
          },
        },
      ],
    };

    saveFleetLocally(customFleet);
    const loaded = loadLocalFleets();
    expect(loaded.length).toBe(1);
    expect(loaded[0]?.name).toBe("Payment Gateway Core");
    expect(loaded[0]?.environments[0]?.platform).toBe("Node.js");
  });

  it("updates existing fleet when saved with same id", () => {
    const fleet: FleetInventory = {
      id: "fleet-100",
      name: "Initial Name",
      sourceType: "CSV",
      isSample: false,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      environments: [],
    };

    saveFleetLocally(fleet);
    expect(loadLocalFleets()[0]?.name).toBe("Initial Name");

    saveFleetLocally({ ...fleet, name: "Updated Name" });
    const loaded = loadLocalFleets();
    expect(loaded.length).toBe(1);
    expect(loaded[0]?.name).toBe("Updated Name");
  });

  it("deletes custom fleet by id", () => {
    const fleet: FleetInventory = {
      id: "fleet-to-delete",
      name: "Temporary Fleet",
      sourceType: "CSV",
      isSample: false,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
      environments: [],
    };

    saveFleetLocally(fleet);
    expect(loadLocalFleets().length).toBe(1);

    deleteFleetLocally("fleet-to-delete");
    expect(loadLocalFleets().length).toBe(0);
  });

  it("dynamically recomputes days_to_eol and risk_level against current UTC date", () => {
    const staleEnv = PRESET_FLEETS[0]!.environments[0]!;
    const refreshedPast = recomputeEnvironmentTimeline({
      ...staleEnv,
      eol_date: "2024-01-01",
      days_to_eol: 999,
      risk_level: "LOW",
    });
    expect(refreshedPast.days_to_eol).toBeLessThan(0);
    expect(refreshedPast.risk_level).toBe("CRITICAL (EOL)");
    expect(refreshedPast.lifecycle_phase).toBe("End of Life");
  });
});
