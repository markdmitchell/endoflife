import { describe, expect, it } from "vitest";
import {
  extractDomainFromUrl,
  getMonogram,
  getMonogramColor,
  getBrandLogoDescriptor,
} from "@/lib/brand-logo";

describe("Brand & Software Logo Service", () => {
  it("extracts clean hostnames and strips www from urls", () => {
    expect(extractDomainFromUrl("https://www.python.org/downloads/")).toBe("python.org");
    expect(extractDomainFromUrl("http://ubuntu.com/desktop")).toBe("ubuntu.com");
    expect(extractDomainFromUrl("https://adoptium.net/temurin/")).toBe("adoptium.net");
    expect(extractDomainFromUrl(null)).toBeNull();
    expect(extractDomainFromUrl("")).toBeNull();
    expect(extractDomainFromUrl("not a valid url @@")).toBeNull();
  });

  it("extracts 2-letter monograms correctly", () => {
    expect(getMonogram("Python")).toBe("PY");
    expect(getMonogram("Red Hat Enterprise Linux")).toBe("RH");
    expect(getMonogram("Node.js")).toBe("NO");
    expect(getMonogram("PostgreSQL")).toBe("PO");
    expect(getMonogram("Go")).toBe("GO");
    expect(getMonogram("")).toBe("SW");
  });

  it("generates deterministic monogram color palettes", () => {
    const color1 = getMonogramColor("Python");
    const color2 = getMonogramColor("Python");
    const color3 = getMonogramColor("Ubuntu");

    expect(color1).toEqual(color2);
    expect(color1.bg).toMatch(/^#[0-9a-f]{6}$/i);
    expect(color1.text).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it("resolves logos via Simple Icons when no Logo.dev token is configured", () => {
    const descriptor = getBrandLogoDescriptor({
      name: "Python",
      slug: "python",
      homepageUrl: "https://www.python.org",
    });

    expect(descriptor.domain).toBe("python.org");
    expect(descriptor.primaryUrl).toContain("cdn.simpleicons.org/python");
    expect(descriptor.monogram).toBe("PY");
  });

  it("resolves known product domains for enterprise software", () => {
    const descriptor = getBrandLogoDescriptor({
      name: "Ubuntu",
      slug: "ubuntu",
    });

    expect(descriptor.domain).toBe("ubuntu.com");
    expect(descriptor.primaryUrl).toContain("simpleicons.org/ubuntu");
  });

  it("handles unknown software gracefully with monogram fallback", () => {
    const descriptor = getBrandLogoDescriptor({
      name: "Custom Internal Service",
      slug: "custom-internal-service-xyz",
    });

    expect(descriptor.primaryUrl).toBeNull();
    expect(descriptor.monogram).toBe("CI");
  });
});
