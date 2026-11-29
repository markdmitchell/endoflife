import { createFileRoute } from "@tanstack/react-router";
import { OSV_CORS_HEADERS } from "@/lib/osv.server";

export const Route = createFileRoute("/api/v1/vulns/batch")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handlePostOsvBatch } = await import("@/lib/osv.server");
        return handlePostOsvBatch(request);
      },
      OPTIONS: async () => {
        return new Response(null, {
          status: 204,
          headers: OSV_CORS_HEADERS,
        });
      },
    },
  },
});
