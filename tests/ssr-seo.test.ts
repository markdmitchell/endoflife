import { describe, expect, it } from "vitest";
import { buildProductJsonLd } from "@/lib/catalog";
import { hasCycleLifecycleChanged } from "@/lib/sync.server";

describe("Workstream 1 & 2: SSR JSON-LD & Bulk Sync Delta Diffing", () => {
  it("generates valid Schema.org SoftwareApplication JSON-LD for product pages", () => {
    const jsonLd = buildProductJsonLd(
      {
        name: "PostgreSQL",
        slug: "postgresql",
        vendor: "PostgreSQL Global Development Group",
        category: "database",
        description: null,
        homepage_url: "https://www.postgresql.org",
        release_cycles: [
          {
            cycle: "16",
            release_date: "2023-09-14",
            eol_date: "2028-11-09",
            latest_version: "16.6",
            status: "supported",
          },
          {
            cycle: "17",
            release_date: "2024-09-26",
            eol_date: "2029-11-08",
            latest_version: "17.2",
            status: "supported",
          },
        ],
      },
      "https://endoflife.tech/product/postgresql",
    );

    expect(jsonLd["@context"]).toBe("https://schema.org");
    expect(jsonLd["@type"]).toBe("SoftwareApplication");
    expect(jsonLd.name).toBe("PostgreSQL");
    expect(jsonLd.softwareVersion).toBe("17.2");
    expect(jsonLd.datePublished).toBe("2024-09-26");
    expect(jsonLd.sameAs).toBe("https://www.postgresql.org");
    expect(jsonLd.publisher).toEqual({
      "@type": "Organization",
      name: "PostgreSQL Global Development Group",
    });
  });

  it("detects cycle lifecycle deltas accurately to prevent duplicate provenance writes", () => {
    const base = {
      eol_date: "2027-06-01",
      support_end: "2027-06-01",
      latest_version: "22.04.5",
      release_date: "2022-04-21",
    };

    expect(hasCycleLifecycleChanged(undefined, base)).toBe(true);
    expect(hasCycleLifecycleChanged({ ...base }, { ...base })).toBe(false);
    expect(hasCycleLifecycleChanged({ ...base }, { ...base, latest_version: "22.04.6" })).toBe(
      true,
    );
    expect(hasCycleLifecycleChanged({ ...base }, { ...base, eol_date: "2029-05-31" })).toBe(true);
  });
});
