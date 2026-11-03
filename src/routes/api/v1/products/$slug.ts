import { createFileRoute } from "@tanstack/react-router";
import { CORS_HEADERS } from "@/lib/api-products.server";

export const Route = createFileRoute("/api/v1/products/$slug")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { handleGetProductBySlug } = await import("@/lib/api-products.server");
        return handleGetProductBySlug(params.slug);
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
