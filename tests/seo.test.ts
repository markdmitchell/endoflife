import { describe, it, expect } from "vitest";
import {
  SITE_URL,
  getCanonicalUrl,
  canonicalLink,
  resolveCanonicalSlug,
  SLUG_CANONICAL_MAP,
} from "../src/lib/seo";

describe("SEO & Canonical URL Engine", () => {
  describe("getCanonicalUrl", () => {
    it("returns root URL with trailing slash for homepage", () => {
      expect(getCanonicalUrl("/")).toBe("https://endoflife.tech/");
      expect(getCanonicalUrl("")).toBe("https://endoflife.tech/");
      expect(getCanonicalUrl("/?search=python")).toBe("https://endoflife.tech/");
      expect(getCanonicalUrl("/#top")).toBe("https://endoflife.tech/");
    });

    it("strips trailing slashes from internal paths", () => {
      expect(getCanonicalUrl("/about/")).toBe("https://endoflife.tech/about");
      expect(getCanonicalUrl("/risk///")).toBe("https://endoflife.tech/risk");
      expect(getCanonicalUrl("/product/python/")).toBe("https://endoflife.tech/product/python");
    });

    it("strips query parameters and hashes from internal paths", () => {
      expect(getCanonicalUrl("/product/python?utm_source=twitter&tab=cve")).toBe(
        "https://endoflife.tech/product/python",
      );
      expect(getCanonicalUrl("/risk?view=grid#export")).toBe("https://endoflife.tech/risk");
    });
  });

  describe("canonicalLink", () => {
    it("generates correct rel=canonical link object for head", () => {
      const link = canonicalLink("/product/python");
      expect(link).toEqual({
        rel: "canonical",
        href: "https://endoflife.tech/product/python",
      });
    });
  });

  describe("resolveCanonicalSlug", () => {
    it("maps known alias slugs to primary canonical slugs", () => {
      expect(resolveCanonicalSlug("microsoft-windows")).toBe("windows");
      expect(resolveCanonicalSlug("microsoft-office")).toBe("office");
      expect(resolveCanonicalSlug("microsoft-visual-studio")).toBe("visual-studio");
      expect(resolveCanonicalSlug("microsoft-sql-server")).toBe("mssqlserver");
      expect(resolveCanonicalSlug("sql-server")).toBe("mssqlserver");
      expect(resolveCanonicalSlug("gke")).toBe("google-kubernetes-engine");
      expect(resolveCanonicalSlug("jira-software")).toBe("jira");
    });

    it("handles casing and url encoding", () => {
      expect(resolveCanonicalSlug("Python")).toBe("python");
      expect(resolveCanonicalSlug("Node.JS")).toBe("node.js");
      expect(resolveCanonicalSlug("microsoft%2Dwindows")).toBe("windows");
    });

    it("preserves already canonical slugs", () => {
      expect(resolveCanonicalSlug("python")).toBe("python");
      expect(resolveCanonicalSlug("ubuntu")).toBe("ubuntu");
      expect(resolveCanonicalSlug("postgresql")).toBe("postgresql");
    });
  });
});
