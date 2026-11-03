import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { z } from "zod";

export const Route = createFileRoute("/api/public/jobs/eol-alerts")({
  staticData: { sitemap: false },
  server: {
    handlers: {
      POST: async ({ request }) => {
        const failure = await authenticateCronRequest(request);
        if (failure) return failure;
        const text = await request.text();
        if (text.length > 1000) return new Response("Too large", { status: 413 });
        try {
          z.object({ kind: z.literal("evaluate") })
            .strict()
            .parse(JSON.parse(text));
        } catch {
          return new Response("Invalid request", { status: 400 });
        }
        const { dispatchAlerts } = await import("@/lib/alerts.server");
        try {
          return Response.json(await dispatchAlerts());
        } catch {
          return new Response("Alert processing failed", { status: 503 });
        }
      },
    },
  },
});
