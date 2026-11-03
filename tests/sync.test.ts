import { describe, it, expect } from "vitest";
import { authenticateSyncRequest, runScheduledSync, CORE_SYNC_SLUGS } from "../src/lib/sync.server";

describe("Automated Upstream Synchronization Engine", () => {
  it("includes essential core runtimes, OSs, and enterprise suites in CORE_SYNC_SLUGS", () => {
    expect(CORE_SYNC_SLUGS).toContain("nodejs");
    expect(CORE_SYNC_SLUGS).toContain("python");
    expect(CORE_SYNC_SLUGS).toContain("ubuntu");
    expect(CORE_SYNC_SLUGS).toContain("postgresql");
    expect(CORE_SYNC_SLUGS).toContain("jira");
  });

  describe("authenticateSyncRequest", () => {
    it("rejects unauthenticated requests", async () => {
      const req = new Request("https://endoflife.tech/api/sync/cron", {
        method: "GET",
      });
      const authorized = await authenticateSyncRequest(req);
      expect(authorized).toBe(false);
    });

    it("allows requests in non-production with local-test header", async () => {
      const req = new Request("https://endoflife.tech/api/sync/cron", {
        method: "GET",
        headers: { "x-sync-bypass": "local-test" },
      });
      const authorized = await authenticateSyncRequest(req);
      expect(authorized).toBe(true);
    });
  });

  describe("runScheduledSync", () => {
    it("safely syncs a product using mock fetch without throwing", async () => {
      const mockFetch = (async (url: string | URL | Request) => {
        const urlStr = url.toString();
        if (urlStr.includes("known_exploited_vulnerabilities")) {
          return new Response(JSON.stringify({ count: 1200, vulnerabilities: [] }), {
            status: 200,
          });
        }
        if (urlStr.includes("nodejs")) {
          return new Response(
            JSON.stringify({
              result: {
                name: "nodejs",
                label: "Node.js",
                category: "lang",
                releases: [
                  {
                    name: "22",
                    releaseDate: "2024-04-23",
                    eolFrom: "2027-04-30",
                    latest: { name: "22.11.0", date: "2024-10-29" },
                  },
                ],
              },
            }),
            { status: 200 },
          );
        }
        return new Response("Not found", { status: 404 });
      }) as unknown as typeof fetch;

      // Mock database client with successful upserts
      const mockDb = {
        from: (table: string) => {
          if (table === "data_sources") {
            return {
              select: () => ({
                eq: () => ({
                  maybeSingle: async () => ({ data: { id: 1 }, error: null }),
                }),
              }),
              update: () => ({
                eq: async () => ({ error: null }),
              }),
            };
          }
          if (table === "products") {
            return {
              upsert: () => ({
                select: () => ({
                  single: async () => ({ data: { id: 101 }, error: null }),
                }),
              }),
            };
          }
          if (table === "release_cycles") {
            return {
              upsert: () => ({
                select: () => ({
                  single: async () => ({ data: { id: 201 }, error: null }),
                }),
              }),
            };
          }
          if (table === "provenance_records") {
            return {
              insert: async () => ({ error: null }),
            };
          }
          return {};
        },
      };

      const report = await runScheduledSync({
        slugs: ["nodejs"],
        maxProducts: 1,
        fetchImpl: mockFetch,
        supabaseClient: mockDb,
      });

      expect(report).toBeDefined();
      expect(report.startedAt).toBeDefined();
      expect(report.completedAt).toBeDefined();
      expect(report.durationMs).toBeGreaterThanOrEqual(0);
      expect(report.kevEntriesRefreshed).toBe(1200);
      expect(report.syncedSlugs).toContain("nodejs");
      expect(report.productsUpdated).toBe(1);
      expect(report.cyclesUpdated).toBe(1);
      expect(report.provenanceLogged).toBe(1);
    });

    it("handles upstream 404s gracefully without halting execution", async () => {
      const mockFetch = (async (url: string | URL | Request) => {
        const urlStr = url.toString();
        if (urlStr.includes("known_exploited_vulnerabilities")) {
          return new Response(JSON.stringify({ count: 50 }), { status: 200 });
        }
        return new Response("Not found", { status: 404, statusText: "Not Found" });
      }) as unknown as typeof fetch;

      const report = await runScheduledSync({
        slugs: ["nonexistent-slug-xyz"],
        maxProducts: 1,
        fetchImpl: mockFetch,
      });

      expect(report).toBeDefined();
      expect(report.errors.length).toBe(1);
      expect(report.errors[0]?.slug).toBe("nonexistent-slug-xyz");
      expect(report.errors[0]?.error).toContain("404");
    });
  });
});
