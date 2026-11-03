import {
  validateWebhook,
  webhookPayload,
  type AlertSettingsInput,
  type AlertAsset,
} from "./alerts";

async function encryptionKey() {
  const secret = process.env["ALERT_WEBHOOK_ENCRYPTION_KEY"];
  if (!secret) throw new Error("Alert delivery is not configured.");
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret));
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function encryptWebhook(value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await encryptionKey(),
    new TextEncoder().encode(value),
  );
  return `${btoa(String.fromCharCode(...iv))}.${btoa(String.fromCharCode(...new Uint8Array(encrypted)))}`;
}
export async function decryptWebhook(value: string) {
  const [ivText, bodyText] = value.split(".");
  if (!ivText || !bodyText) throw new Error("Reconnect your notification channel.");
  const iv = Uint8Array.from(atob(ivText), (char) => char.charCodeAt(0));
  const bytes = Uint8Array.from(atob(bodyText), (char) => char.charCodeAt(0));
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv },
    await encryptionKey(),
    bytes,
  );
  return new TextDecoder().decode(decrypted);
}
export async function sendWebhook(
  encrypted: string,
  channel: AlertSettingsInput["channel"],
  asset?: AlertAsset,
  days = 0,
) {
  const url = validateWebhook(await decryptWebhook(encrypted), channel);
  const response = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(4000),
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(webhookPayload(channel, asset, days)),
  });
  await response.body?.cancel();
  if (!response.ok)
    throw new Error(`Notification provider rejected delivery (HTTP ${response.status}).`);
}

export async function dispatchAlerts() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const result = await supabaseAdmin.rpc("claim_eol_alerts");
  if (result.error) throw new Error("Alert evaluation failed.");
  const outcomes = await Promise.all(
    (result.data ?? []).map(async (job) => {
      let status: "delivered" | "failed" = "delivered";
      let error: string | null = null;
      try {
        if (job.channel !== "slack" && job.channel !== "teams" && job.channel !== "discord")
          throw new Error("Invalid channel");
        const today = new Date().toISOString().slice(0, 10);
        const days = Math.round(
          (Date.parse(`${job.eol_date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000,
        );
        await sendWebhook(
          job.webhook_ciphertext,
          job.channel,
          {
            asset_key: "",
            product: job.product,
            version: job.version,
            eol_date: job.eol_date,
            waiver_expires: null,
          },
          days,
        );
      } catch {
        status = "failed";
        error =
          "Delivery failed. Check your channel or try a test. Automatic retries are limited to three attempts.";
      }
      const updated = await supabaseAdmin
        .from("alert_deliveries")
        .update({
          status,
          error,
          delivered_at: status === "delivered" ? new Date().toISOString() : null,
        })
        .eq("id", job.delivery_id)
        .eq("status", "sending");
      if (updated.error) throw new Error("Could not record delivery outcome.");
      return status;
    }),
  );
  return {
    processed: outcomes.length,
    delivered: outcomes.filter((s) => s === "delivered").length,
  };
}
