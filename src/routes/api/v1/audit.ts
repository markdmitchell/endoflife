import { createFileRoute } from "@tanstack/react-router";
import { AUDIT_CORS_HEADERS } from "@/lib/cicd-audit.server";

export const Route = createFileRoute("/api/v1/audit")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handlePostAudit } = await import("@/lib/cicd-audit.server");
        return handlePostAudit(request);
      },
      OPTIONS: async () => {
        return new Response(null, {
          status: 204,
          headers: AUDIT_CORS_HEADERS,
        });
      },
    },
  },
});
