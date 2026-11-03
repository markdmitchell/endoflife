import { z } from "zod";
import { actionKey } from "./action-tracking";
import type { SbomParsedEnvironment } from "./sbom";

export const ALERT_THRESHOLDS = [180, 90, 60, 30, 0] as const;
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Enter a valid calendar date.");
export const alertAssetSchema = z.object({
  asset_key: z.string().min(1).max(1000),
  product: z.string().trim().min(1).max(200),
  version: z.string().trim().min(1).max(200),
  eol_date: dateSchema.nullable(),
  waiver_expires: dateSchema.nullable(),
});
export type AlertAsset = z.infer<typeof alertAssetSchema>;
export const settingsSchema = z.object({
  channel: z.enum(["slack", "teams", "discord"]),
  webhook: z.string().max(3000).optional(),
  thresholds: z
    .array(z.number().refine((n) => ALERT_THRESHOLDS.some((t) => t === n)))
    .min(1)
    .max(5),
  active: z.boolean(),
  assets: z.array(alertAssetSchema).min(1).max(200).optional(),
});
export type AlertSettingsInput = z.infer<typeof settingsSchema>;

export function monitoringAssets(environments: SbomParsedEnvironment[]): AlertAsset[] {
  return environments.map((env) => ({
    asset_key: actionKey(env),
    product: env.platform,
    version: env.version,
    eol_date: env.eol_date,
    waiver_expires: env.riskAccepted?.expiresAt || null,
  }));
}

export function milestone(asset: AlertAsset, thresholds: number[], today: string, status?: string) {
  if (status === "Remediated" || !asset.eol_date) return null;
  if (asset.waiver_expires && asset.waiver_expires >= today) return null;
  const days = Math.round(
    (Date.parse(`${asset.eol_date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000,
  );
  if (!Number.isFinite(days)) return null;
  if (days <= 0) return thresholds.includes(0) ? { threshold: 0, days } : null;
  const threshold = [...thresholds].filter((n) => n > 0 && days <= n).sort((a, b) => a - b)[0];
  return threshold === undefined ? null : { threshold, days };
}

// Fixed provider hosts prevent private-network access and DNS rebinding on user-owned hosts.
export function validateWebhook(raw: string, channel: AlertSettingsInput["channel"]): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("Enter a valid HTTPS webhook URL.");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    (url.port && url.port !== "443") ||
    url.hash
  )
    throw new Error(
      "Use a provider HTTPS webhook without credentials, a custom port, or fragment.",
    );
  const host = url.hostname.toLowerCase();
  const slack =
    host === "hooks.slack.com" &&
    /^\/services\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+\/[A-Za-z0-9_-]+$/.test(url.pathname) &&
    !url.search;
  const discord =
    (host === "discord.com" || host === "discordapp.com") &&
    /^\/api\/webhooks\/\d+\/[A-Za-z0-9._-]+$/.test(url.pathname) &&
    !url.search;
  const teams =
    (host === "outlook.office.com" && url.pathname.startsWith("/webhook/")) ||
    (/^[a-z0-9-]+\.webhook\.office\.com$/.test(host) && url.pathname.startsWith("/webhookb2/")) ||
    (/^[a-z0-9-]+\.(?:[a-z0-9-]+\.)?logic\.azure\.com$/.test(host) &&
      /^\/workflows\/[^/]+\/triggers\/manual\/paths\/invoke$/.test(url.pathname) &&
      url.searchParams.has("sig")) ||
    (/^[a-z0-9-]+\.[a-z0-9-]+\.environment\.api\.powerplatform\.com$/.test(host) &&
      url.pathname.startsWith("/powerautomate/automations/direct/workflows/") &&
      url.searchParams.has("sig"));
  if (!(channel === "slack" ? slack : channel === "teams" ? teams : discord))
    throw new Error(
      "Use an official webhook URL for the selected channel. Custom endpoints are not supported.",
    );
  return url;
}

export function webhookPayload(
  channel: AlertSettingsInput["channel"],
  asset?: AlertAsset,
  days = 0,
) {
  const title = asset
    ? `EOL alert: ${asset.product} ${asset.version}`
    : "endoflife.tech: webhook test";
  const details = asset
    ? `EOL date: ${asset.eol_date}. ${days <= 0 ? "End of life reached" : `${days} days remaining`}. Review lifecycle evidence and plan remediation.`
    : "Notification channel connected.";
  if (channel === "slack")
    return {
      text: `${title}\n${details}`,
      blocks: [{ type: "section", text: { type: "plain_text", text: `${title}\n${details}` } }],
    };
  if (channel === "discord")
    return { content: `${title}\n${details}`, allowed_mentions: { parse: [] } };
  return {
    type: "message",
    attachments: [
      {
        contentType: "application/vnd.microsoft.card.adaptive",
        contentUrl: null,
        content: {
          type: "AdaptiveCard",
          version: "1.2",
          body: [
            { type: "TextBlock", text: title, weight: "Bolder", wrap: true },
            { type: "TextBlock", text: details, wrap: true },
          ],
        },
      },
    ],
  };
}
