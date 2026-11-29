import { describe, expect, it } from "vitest";
import {
  analyzeProductCadence,
  classifyCycleTrack,
  predictCycleEol,
  type CycleCadenceInput,
} from "@/lib/predictive-eol";

describe("Predictive EOL Cadence Engine", () => {
  const pythonCycles: CycleCadenceInput[] = [
    { cycle: "3.14", release_date: "2025-10-07", eol_date: null },
    { cycle: "3.13", release_date: "2024-10-07", eol_date: "2029-10-31" },
    { cycle: "3.12", release_date: "2023-10-02", eol_date: "2028-10-02" },
    { cycle: "3.11", release_date: "2022-10-24", eol_date: "2027-10-24" },
    { cycle: "3.10", release_date: "2021-10-04", eol_date: "2026-10-04" },
    { cycle: "3.9", release_date: "2020-10-05", eol_date: "2025-10-05" },
  ];

  it("forecasts consistent 5-year support horizon with high confidence for unreleased EOL cycles", () => {
    const target = pythonCycles[0]!;
    const prediction = predictCycleEol(target, pythonCycles, "python");

    expect(prediction).not.toBeNull();
    expect(prediction!.isAdvisory).toBe(true);
    expect(prediction!.estimatedSupportMonths).toBe(60);
    expect(prediction!.estimatedEolDate.startsWith("2030-10-")).toBe(true);
    expect(prediction!.confidenceTier).toBe("high");
    expect(prediction!.confidenceScore).toBeGreaterThanOrEqual(85);
    expect(prediction!.sampleSize).toBe(5);
  });

  it("never overwrites or predicts for cycles that already have a vendor-published EOL date", () => {
    const publishedCycle = pythonCycles[1]!;
    expect(predictCycleEol(publishedCycle, pythonCycles, "python")).toBeNull();
  });

  it("separates LTS vs interim tracks accurately for Ubuntu YY.04 vs YY.10 releases", () => {
    const ubuntuCycles: CycleCadenceInput[] = [
      { cycle: "26.04", release_date: "2026-04-23", eol_date: null },
      { cycle: "25.10", release_date: "2025-10-16", eol_date: null },
      { cycle: "24.10", release_date: "2024-10-10", eol_date: "2025-07-10" },
      { cycle: "24.04", release_date: "2024-04-25", eol_date: "2029-04-25" },
      { cycle: "23.10", release_date: "2023-10-12", eol_date: "2024-07-11" },
      { cycle: "22.04", release_date: "2022-04-21", eol_date: "2027-04-21" },
      { cycle: "20.04", release_date: "2020-04-23", eol_date: "2025-04-23" },
    ];

    expect(classifyCycleTrack(ubuntuCycles[0]!, "ubuntu")).toBe("lts");
    expect(classifyCycleTrack(ubuntuCycles[1]!, "ubuntu")).toBe("standard");

    const ltsPred = predictCycleEol(ubuntuCycles[0]!, ubuntuCycles, "ubuntu");
    const interimPred = predictCycleEol(ubuntuCycles[1]!, ubuntuCycles, "ubuntu");

    expect(ltsPred).not.toBeNull();
    expect(ltsPred!.track).toBe("lts");
    expect(ltsPred!.estimatedSupportMonths).toBe(60);
    expect(ltsPred!.estimatedEolDate.startsWith("2031-04-")).toBe(true);

    expect(interimPred).not.toBeNull();
    expect(interimPred!.track).toBe("standard");
    expect(interimPred!.estimatedSupportMonths).toBe(9);
    expect(interimPred!.estimatedEolDate.startsWith("2026-07-")).toBe(true);

    const summary = analyzeProductCadence(ubuntuCycles, "ubuntu");
    expect(summary).not.toBeNull();
    expect(summary!.isDualTrack).toBe(true);
    expect(summary!.cadenceLabel).toContain("60m LTS");
  });

  it("detects even-major LTS parity automatically when historical even majors outlast odd majors", () => {
    const runtimeCycles: CycleCadenceInput[] = [
      { cycle: "26", release_date: "2026-04-20", eol_date: null },
      { cycle: "24", release_date: "2025-04-22", eol_date: "2028-04-30" },
      { cycle: "23", release_date: "2024-10-15", eol_date: "2025-06-01" },
      { cycle: "22", release_date: "2024-04-24", eol_date: "2027-04-30" },
      { cycle: "21", release_date: "2023-10-17", eol_date: "2024-06-01" },
    ];

    const pred = predictCycleEol(runtimeCycles[0]!, runtimeCycles, "custom-runtime");
    expect(pred).not.toBeNull();
    expect(pred!.track).toBe("lts");
    expect(pred!.estimatedSupportMonths).toBe(36);
  });

  it("returns null when fewer than 2 historical cycles exist", () => {
    const sparse: CycleCadenceInput[] = [
      { cycle: "2.0", release_date: "2026-01-01", eol_date: null },
      { cycle: "1.0", release_date: "2024-01-01", eol_date: "2026-01-01" },
    ];
    expect(predictCycleEol(sparse[0]!, sparse, "sparse-tool")).toBeNull();
  });
});
