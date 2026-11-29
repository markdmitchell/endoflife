import { describe, expect, it } from "vitest";
import {
  buildCandidateKeys,
  extractDomainFromUrl,
  extractGitHubOwnerAvatar,
  getBrandLogoDescriptor,
  getMonogram,
  getMonogramColor,
} from "@/lib/brand-logo";
import { searchLogoDevBrand } from "@/lib/logodev.server";

describe("Brand & Software Logo Service", () => {
  it("extracts clean hostnames, strips docs subdomains, and preserves cloud hosts", () => {
    expect(extractDomainFromUrl("https://www.python.org/downloads/")).toBe("python.org");
    expect(extractDomainFromUrl("https://devguide.python.org/versions/")).toBe("python.org");
    expect(extractDomainFromUrl("http://ubuntu.com/desktop")).toBe("ubuntu.com");
    expect(extractDomainFromUrl("https://cloud.google.com/kubernetes-engine")).toBe(
      "cloud.google.com",
    );
    expect(extractDomainFromUrl("https://github.com/facebook/react")).toBeNull();
    expect(extractDomainFromUrl(null)).toBeNull();
    expect(extractDomainFromUrl("")).toBeNull();
    expect(extractDomainFromUrl("not a valid url @@")).toBeNull();
  });

  it("extracts GitHub organization avatars from repository homepage URLs", () => {
    expect(extractGitHubOwnerAvatar("https://github.com/prometheus/prometheus", 128)).toBe(
      "https://github.com/prometheus.png?size=128",
    );
    expect(extractGitHubOwnerAvatar("https://www.python.org")).toBeNull();
  });

  it("extracts 2-letter monograms and deterministic palettes", () => {
    expect(getMonogram("Python")).toBe("PY");
    expect(getMonogram("Red Hat Enterprise Linux")).toBe("RH");
    expect(getMonogram("Node.js")).toBe("NO");
    expect(getMonogram("")).toBe("SW");

    const color1 = getMonogramColor("Python");
    const color2 = getMonogramColor("Python");
    expect(color1).toEqual(color2);
    expect(color1.bg).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("resolves compound vendor-prefixed slugs and corporate vendor suffixes", () => {
    expect(buildCandidateKeys("Microsoft Exchange Server", "microsoft-exchange-server")).toContain(
      "microsoft",
    );
    expect(buildCandidateKeys("VMware vSphere", "vmware-vsphere", "Broadcom / VMware")).toContain(
      "vmware",
    );

    const msExchange = getBrandLogoDescriptor({
      name: "Microsoft Exchange Server",
      slug: "microsoft-exchange-server",
      vendor: "Microsoft Corporation",
      logoDevToken: "pk_test_demo",
    });
    expect(msExchange.domain).toBe("microsoft.com");
    expect(msExchange.primaryUrl).toContain("img.logo.dev/microsoft.com?token=pk_test_demo");

    const apacheKafka = getBrandLogoDescriptor({
      name: "Apache Kafka",
      slug: "apache-kafka",
      vendor: "Apache Software Foundation",
      logoDevToken: "",
    });
    expect(apacheKafka.primaryUrl).toBe("https://cdn.simpleicons.org/apachekafka");
  });

  it("resolves keyless waterfall cleanly without calling tokenless img.logo.dev", () => {
    const descriptor = getBrandLogoDescriptor({
      name: "Python",
      slug: "python",
      homepageUrl: "https://www.python.org",
      logoDevToken: "",
    });

    expect(descriptor.domain).toBe("python.org");
    expect(descriptor.primaryUrl).toBe("https://cdn.simpleicons.org/python");
    expect(descriptor.urls.some((u) => u.includes("img.logo.dev"))).toBe(false);
  });

  it("uses Logo.dev Brand-Name endpoint for unmapped commercial vendors and skips internal placeholders", () => {
    const unmappedVendor = getBrandLogoDescriptor({
      name: "Acme Enterprise Appliance",
      slug: "acme-enterprise-appliance",
      vendor: "Acme Corp",
      logoDevToken: "pk_test_demo",
    });
    expect(unmappedVendor.primaryUrl).toContain("img.logo.dev/name/Acme");

    const internal = getBrandLogoDescriptor({
      name: "Custom Internal Service",
      slug: "custom-internal-service-xyz",
      logoDevToken: "",
    });
    expect(internal.primaryUrl).toBeNull();
    expect(internal.monogram).toBe("CI");
  });

  it("resolves domains via server-only Logo.dev Brand Search helper without exposing secret keys", async () => {
    const prevKey = process.env["LOGODEV_SECRET_KEY"];
    process.env["LOGODEV_SECRET_KEY"] = "sk_unit_test_secret";
    try {
      const mockFetch = (async () =>
        new Response(JSON.stringify([{ name: "Progress Software", domain: "progress.com" }]), {
          status: 200,
        })) as unknown as typeof fetch;

      const res = await searchLogoDevBrand("IpswitchTest", mockFetch);
      expect(res).toEqual({
        found: true,
        name: "Progress Software",
        domain: "progress.com",
      });
    } finally {
      if (prevKey === undefined) delete process.env["LOGODEV_SECRET_KEY"];
      else process.env["LOGODEV_SECRET_KEY"] = prevKey;
    }
  });
});
