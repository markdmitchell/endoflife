import { describe, it, expect, vi } from "vitest";
import {
  handleGetProducts,
  handleGetProductBySlug,
  CORS_HEADERS,
  JSON_CACHE_HEADERS,
} from "../src/lib/api-products.server";

describe("Public Read-Only JSON API", () => {
  it("provides CORS and Cache-Control headers", () => {
    expect(CORS_HEADERS["Access-Control-Allow-Origin"]).toBe("*");
    expect(JSON_CACHE_HEADERS["Content-Type"]).toContain("application/json");
    expect(JSON_CACHE_HEADERS["Cache-Control"]).toContain("public");
  });

  describe("GET /api/v1/products", () => {
    it("returns paginated list of products with metadata", async () => {
      const request = new Request("https://endoflife.tech/api/v1/products?limit=5");
      const res = await handleGetProducts(request);
      expect(res.status).toBe(200);
      expect(res.headers.get("access-control-allow-origin")).toBe("*");
      expect(res.headers.get("content-type")).toContain("application/json");

      const body = await res.json();
      expect(body.apiVersion).toBe("1.0");
      expect(Array.isArray(body.products)).toBe(true);
      expect(body.limit).toBe(5);
      expect(body.offset).toBe(0);

      if (body.products.length > 0) {
        const first = body.products[0];
        expect(first).toHaveProperty("name");
        expect(first).toHaveProperty("slug");
        expect(first).toHaveProperty("overallStatus");
        expect(first).toHaveProperty("canonicalUrl");
        expect(first).toHaveProperty("apiUrl");
      }
    });

    it("respects search query parameters", async () => {
      const request = new Request("https://endoflife.tech/api/v1/products?search=python&limit=3");
      const res = await handleGetProducts(request);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(Array.isArray(body.products)).toBe(true);
      for (const p of body.products) {
        expect(p.name.toLowerCase()).toContain("python");
      }
    });
  });

  describe("GET /api/v1/products/:slug", () => {
    it("returns 404 on nonexistent product", async () => {
      const res = await handleGetProductBySlug("definitely-nonexistent-product-xyz-123");
      expect(res.status).toBe(404);
      const body = await res.json();
      expect(body.error).toBe("Product not found");
      expect(body.apiVersion).toBe("1.0");
    });

    it("returns detailed product data with cycles and threat intel for known product", async () => {
      const res = await handleGetProductBySlug("python");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.apiVersion).toBe("1.0");
      expect(body.product).toBeDefined();
      expect(body.product.name.toLowerCase()).toContain("python");
      expect(Array.isArray(body.product.cycles)).toBe(true);
      expect(body.product.cycles.length).toBeGreaterThan(0);
      expect(body.product.threatIntel).toBeDefined();
      expect(body.product.threatIntel).toHaveProperty("hasCisaKev");
      expect(body.product.threatIntel).toHaveProperty("recommendedUpgrade");
    });

    it("resolves alias slugs automatically (e.g. microsoft-windows -> windows)", async () => {
      const res = await handleGetProductBySlug("microsoft-windows");
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.product).toBeDefined();
      expect(body.product.canonicalSlug).toBe("windows");
      expect(body.product.canonicalUrl).toContain("/product/");
    });
  });
});
