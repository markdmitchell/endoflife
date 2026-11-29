import { describe, expect, it, vi } from "vitest";
import type { CatalogProduct } from "@/lib/catalog";
import { handlePostOsvBatch, queryOsvBatch } from "@/lib/osv.server";
import { detectDistroBackport, parseSbom } from "@/lib/sbom";

const MOCK_CATALOG: CatalogProduct[] = [
  {
    id: "prod-openssl",
    name: "OpenSSL",
    slug: "openssl",
    vendor: "OpenSSL Foundation",
    category: "framework",
    homepage_url: "https://www.openssl.org",
    release_cycles: [
      {
        id: "cyc-openssl-1.1.1",
        cycle: "1.1.1",
        release_date: "2018-09-11",
        eol_date: "2023-09-11",
        status: "end_of_life",
        latest_version: "1.1.1w",
      },
      {
        id: "cyc-openssl-3.0",
        cycle: "3.0",
        release_date: "2021-09-07",
        eol_date: "2026-09-07",
        status: "supported",
        latest_version: "3.0.15",
      },
    ],
  },
];

describe("Workstream 3: Distro-Backport Intelligence, SBOM Scope & Live OSV.dev Batch", () => {
  it("recognizes Ubuntu, Debian, RHEL, and Amazon Linux backport qualifiers", () => {
    const ubuntu = detectDistroBackport(
      "1.1.1f-1ubuntu2.22",
      "pkg:deb/ubuntu/openssl@1.1.1f-1ubuntu2.22?distro=ubuntu-22.04",
    );
    expect(ubuntu).toEqual({
      distroKey: "ubuntu-22.04",
      distroLabel: "Ubuntu 22.04 LTS",
      distroEolDate: "2027-06-01",
      upstreamVersion: "1.1.1f",
    });

    const deb12 = detectDistroBackport("3.0.14-1~deb12u2+deb12u1");
    expect(deb12?.distroLabel).toBe("Debian 12 (Bookworm)");
    expect(deb12?.distroEolDate).toBe("2028-06-10");

    const rhel9 = detectDistroBackport("3.0.7-27.el9_4");
    expect(rhel9?.distroLabel).toBe("RHEL 9");
    expect(rhel9?.distroEolDate).toBe("2032-05-31");

    const amzn = detectDistroBackport("3.0.8-1.amzn2023.0.14");
    expect(amzn?.distroLabel).toBe("Amazon Linux 2023");
  });

  it("prevents false-positive EOL alerts on Ubuntu 22.04 backported OpenSSL 1.1.1f while surfacing unmatched libraries", () => {
    const cyclonedx = JSON.stringify({
      bomFormat: "CycloneDX",
      specVersion: "1.5",
      metadata: { component: { name: "ubuntu-payment-worker" } },
      components: [
        {
          name: "openssl",
          version: "1.1.1f-1ubuntu2.22",
          purl: "pkg:deb/ubuntu/openssl@1.1.1f-1ubuntu2.22?distro=ubuntu-22.04",
        },
        {
          name: "lodash",
          version: "4.17.20",
          purl: "pkg:npm/lodash@4.17.20",
        },
      ],
    });

    const parsed = parseSbom(cyclonedx, MOCK_CATALOG);
    expect(parsed.totalComponentsFound).toBe(2);
    expect(parsed.matchedEnvironments).toHaveLength(1);
    expect(parsed.unmatchedComponents).toEqual([
      {
        name: "lodash",
        version: "4.17.20",
        purl: "pkg:npm/lodash@4.17.20",
      },
    ]);

    const opensslEnv = parsed.matchedEnvironments[0]!;
    expect(opensslEnv.distroBackport).toEqual({
      distroLabel: "Ubuntu 22.04 LTS",
      distroEolDate: "2027-06-01",
    });
    expect(opensslEnv.eol_date).toBe("2027-06-01");
    expect(opensslEnv.risk_level).not.toBe("CRITICAL (EOL)");
  });

  it("queries OSV.dev batch endpoint using anonymous package coordinates without hostnames", async () => {
    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              vulns: [
                {
                  id: "GHSA-35jh-r3h4-6jhm",
                  aliases: ["CVE-2021-23337"],
                  summary: "Command Injection in lodash",
                },
              ],
            },
            { vulns: [] },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const results = await queryOsvBatch(
      [
        {
          key: "lib:lodash@4.17.20",
          name: "lodash",
          version: "4.17.20",
          purl: "pkg:npm/lodash@4.17.20",
        },
        {
          key: "env:1",
          name: "express",
          version: "4.21.2",
          purl: "pkg:npm/express@4.21.2",
        },
      ],
      mockFetch as unknown as typeof fetch,
    );

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    const sentPayload = JSON.parse(String(init.body)) as {
      queries: Array<{ package: { purl?: string }; version: string }>;
    };
    expect(sentPayload.queries).toEqual([
      { package: { purl: "pkg:npm/lodash" }, version: "4.17.20" },
      { package: { purl: "pkg:npm/express" }, version: "4.21.2" },
    ]);

    expect(results[0]).toEqual({
      key: "lib:lodash@4.17.20",
      name: "lodash",
      version: "4.17.20",
      vulnCount: 1,
      advisoryIds: ["CVE-2021-23337"],
      topSummary: "Command Injection in lodash",
    });
    expect(results[1]?.vulnCount).toBe(0);
  });

  it("validates POST /api/v1/vulns/batch payloads cleanly", async () => {
    const badReq = new Request("http://localhost/api/v1/vulns/batch", {
      method: "POST",
      body: JSON.stringify({ wrong: true }),
    });
    const res = await handlePostOsvBatch(badReq);
    expect(res.status).toBe(400);
  });
});
