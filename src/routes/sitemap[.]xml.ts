import { createFileRoute } from "@tanstack/react-router";
import { getRouterInstance } from "@tanstack/react-start";
import { resolveCanonicalSlug } from "@/lib/seo";
import {
  isSitemapRouteIncluded,
  sitemapPathForLocation,
  sitemapStaticPaths,
  sitemapXML,
  type SitemapEntry,
} from "@/lib/sitemap";

const BASE_URL = "https://endoflife.tech";

export const Route = createFileRoute("/sitemap.xml")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async () => {
        if (!BASE_URL) {
          return new Response("Sitemap domain not configured", {
            status: 503,
            headers: { "Cache-Control": "no-store" },
          });
        }
        const router = await getRouterInstance();
        const entries: SitemapEntry[] = sitemapStaticPaths(router).map((path) => ({ path }));

        // Dynamic catalog product pages (/product/$slug), read with the public
        // publishable key so existing public SELECT policies apply.
        const productRouteId = "/product/$slug";
        if (isSitemapRouteIncluded(router.routesById[productRouteId])) {
          const { createClient } = await import("@supabase/supabase-js");
          const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
          const supabase = createClient(process.env["SUPABASE_URL"]!, key, {
            auth: { persistSession: false, autoRefreshToken: false },
            global: {
              fetch: (input, init) => {
                const headers = new Headers(init?.headers);
                // Opaque sb_ keys are not JWTs; send apikey without the default bearer.
                if (key.startsWith("sb_") && headers.get("Authorization") === "Bearer " + key)
                  headers.delete("Authorization");
                headers.set("apikey", key);
                return fetch(input, { ...init, headers });
              },
            },
          });
          const seenCanonical = new Set<string>();
          const pageSize = 1000;
          for (let offset = 0; ;) {
            const { data, error } = await supabase
              .from("products")
              .select("slug, release_cycles(id)")
              .order("id")
              .range(offset, offset + pageSize - 1);
            if (error) throw error;
            if (data.length === 0) break;
            for (const row of data) {
              const canonical = resolveCanonicalSlug(row.slug);
              // 1. Skip non-canonical aliases (e.g. microsoft-windows -> windows)
              if (row.slug !== canonical) continue;
              // 2. Prevent duplicate entries
              if (seenCanonical.has(canonical)) continue;
              // 3. Exclude products with 0 release cycles (thin/stub pages that cause soft-404 / duplicates)
              if (!row.release_cycles || (row.release_cycles as Array<unknown>).length === 0)
                continue;

              seenCanonical.add(canonical);

              const location = router.buildLocation({
                to: "/product/$slug",
                params: { slug: canonical },
                search: () => ({}),
                hash: "",
              });
              const path = sitemapPathForLocation(router, location, productRouteId);
              if (path) entries.push({ path });
            }
            offset += data.length;
          }
        }

        if (entries.length === 0) {
          return new Response(
            'No pages are included in this sitemap. Check route decisions and ancestor exclusions. Setting "exclude-subtree" on the root excludes the entire site.',
            { status: 404, headers: { "Cache-Control": "no-store" } },
          );
        }
        return new Response(sitemapXML(BASE_URL, entries), {
          headers: { "Content-Type": "application/xml", "Cache-Control": "public, max-age=3600" },
        });
      },
    },
  },
});
