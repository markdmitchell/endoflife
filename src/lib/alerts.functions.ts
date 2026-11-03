import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { settingsSchema, validateWebhook } from "./alerts";

export const loadAlertSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const subscription = await context.supabase
      .from("alert_subscriptions")
      .select("id,channel,webhook_host,thresholds,is_active,updated_at,assets")
      .eq("owner_id", context.userId)
      .maybeSingle();
    if (subscription.error) throw new Error("Notification preferences could not be loaded.");
    const history = await context.supabase
      .from("alert_deliveries")
      .select(
        "id,product,version,threshold_hit,channel,status,delivered_at,created_at,error,attempts",
      )
      .eq("owner_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(20);
    if (history.error) throw new Error("Delivery history could not be loaded.");
    return { subscription: subscription.data, history: history.data ?? [] };
  });

export const saveAlertSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => settingsSchema.parse(input))
  .handler(async ({ data, context }) => {
    const existing = await context.supabase
      .from("alert_subscriptions")
      .select("id,webhook_ciphertext,webhook_host,channel")
      .eq("owner_id", context.userId)
      .maybeSingle();
    if (existing.error) throw new Error("Notification preferences could not be loaded.");
    let encrypted = existing.data?.webhook_ciphertext;
    let host = existing.data?.webhook_host;
    if (data.webhook) {
      const url = validateWebhook(data.webhook, data.channel);
      const { encryptWebhook } = await import("./alerts.server");
      encrypted = await encryptWebhook(url.href);
      host = url.hostname;
    } else if (existing.data?.channel !== data.channel)
      throw new Error("Enter a webhook for the new channel.");
    if (!encrypted || !host) throw new Error("Enter your channel webhook.");
    if (!existing.data && !data.assets) throw new Error("Select an uploaded inventory to monitor.");
    const result = await context.supabase.from("alert_subscriptions").upsert(
      {
        owner_id: context.userId,
        channel: data.channel,
        webhook_ciphertext: encrypted,
        webhook_host: host,
        thresholds: [...new Set(data.thresholds)],
        is_active: data.active,
        updated_at: new Date().toISOString(),
        ...(data.assets ? { assets: data.assets } : {}),
      },
      { onConflict: "owner_id" },
    );
    if (result.error) throw new Error("Notification preferences were not saved.");
    return { saved: true };
  });

export const testAlertWebhook = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const claimed = await context.supabase.rpc("claim_alert_test");
    if (claimed.error || !claimed.data)
      throw new Error("Save a channel first, then allow one minute between tests.");
    const result = await context.supabase
      .from("alert_subscriptions")
      .select("webhook_ciphertext,channel")
      .eq("owner_id", context.userId)
      .single();
    if (result.error || !result.data) throw new Error("Save a channel before testing.");
    const channel = result.data.channel;
    if (channel !== "slack" && channel !== "teams" && channel !== "discord")
      throw new Error("Invalid channel.");
    const { sendWebhook } = await import("./alerts.server");
    try {
      await sendWebhook(result.data.webhook_ciphertext, channel);
    } catch {
      throw new Error("Test delivery failed. Check the webhook and provider settings.");
    }
    return { sent: true };
  });

export const removeAlertSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const result = await context.supabase
      .from("alert_subscriptions")
      .delete()
      .eq("owner_id", context.userId);
    if (result.error) throw new Error("Monitoring could not be removed.");
    return { removed: true };
  });
