import { createFileRoute } from "@tanstack/react-router";
import { CORS_HEADERS } from "@/lib/api-products.server";

export const Route = createFileRoute("/api/v1/products/")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { handleGetProducts } = await import("@/lib/api-products.server");
        return handleGetProducts(request);
      },
      OPTIONS: async () => {
        return new Response(null, {
          status: 204,
          headers: CORS_HEADERS,
        });
      },
    },
  },
});
