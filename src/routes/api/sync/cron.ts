import { createFileRoute } from "@tanstack/react-router";
import { CORS_HEADERS } from "@/lib/api-products.server";
import { authenticateSyncRequest, runScheduledSync } from "@/lib/sync.server";

export const Route = createFileRoute("/api/sync/cron")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      GET: async ({ request }) => {
        const authorized = await authenticateSyncRequest(request);
        if (!authorized) {
          return new Response(
            JSON.stringify({
              error: "Unauthorized",
              message: "Valid cron or administrative authorization required.",
            }),
            {
              status: 401,
              headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
            },
          );
        }

        const url = new URL(request.url);
        const modeParam = url.searchParams.get("mode");
        const maxParam = Number.parseInt(url.searchParams.get("maxProducts") || "", 10);
        const report = await runScheduledSync({
          ...(modeParam === "targeted" || modeParam === "bulk" ? { mode: modeParam } : {}),
          ...(!Number.isNaN(maxParam) && maxParam > 0 ? { maxProducts: maxParam } : {}),
        });
        return new Response(JSON.stringify(report), {
          status: report.success ? 200 : 207,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        });
      },
      POST: async ({ request }) => {
        const authorized = await authenticateSyncRequest(request);
        if (!authorized) {
          return new Response(
            JSON.stringify({
              error: "Unauthorized",
              message: "Valid cron or administrative authorization required.",
            }),
            {
              status: 401,
              headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
            },
          );
        }

        let bodyOptions: { slugs?: string[]; maxProducts?: number } = {};
        try {
          bodyOptions = await request.json();
        } catch {
          // Empty or non-JSON body is valid
        }

        const report = await runScheduledSync(bodyOptions);
        return new Response(JSON.stringify(report), {
          status: report.success ? 200 : 207,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        });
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
