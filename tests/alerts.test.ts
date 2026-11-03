import { describe, expect, it, vi, afterEach } from "vitest";
import {
  milestone,
  settingsSchema,
  validateWebhook,
  webhookPayload,
  type AlertAsset,
} from "../src/lib/alerts";
import { encryptWebhook, decryptWebhook, sendWebhook } from "../src/lib/alerts.server";

const asset: AlertAsset = {
  asset_key: "asset",
  product: "Node.js",
  version: "18",
  eol_date: "2027-05-01",
  waiver_expires: null,
};
describe("EOL alert rules", () => {
  for (const days of [180, 90, 60, 30])
    it(`selects the ${days}-day milestone using UTC calendar days`, () => {
      const today = new Date(Date.parse("2027-05-01T00:00:00Z") - days * 86400000)
        .toISOString()
        .slice(0, 10);
      expect(milestone(asset, [180, 90, 60, 30, 0], today)).toEqual({ threshold: days, days });
    });
  it("selects only the most urgent milestone when joining late", () => {
    expect(milestone(asset, [180, 90, 60, 30, 0], "2027-04-20")).toEqual({
      threshold: 30,
      days: 11,
    });
  });
  it("fires EOL now on the lifecycle date", () => {
    expect(milestone(asset, [0], "2027-05-01")).toEqual({ threshold: 0, days: 0 });
  });
  it("does not send old pre-EOL tiers after EOL if immediate is disabled", () => {
    expect(milestone(asset, [180, 90, 60, 30], "2027-05-02")).toBeNull();
  });
  it("suppresses remediated assets", () => {
    expect(milestone(asset, [180], "2027-04-20", "Remediated")).toBeNull();
  });
  it("does not suppress in-progress work", () => {
    expect(milestone(asset, [30], "2027-04-20", "In progress")?.threshold).toBe(30);
  });
  it("suppresses a waiver through its expiry date", () => {
    expect(milestone({ ...asset, waiver_expires: "2027-04-20" }, [30], "2027-04-20")).toBeNull();
  });
  it("resumes alerts after a waiver expires", () => {
    expect(
      milestone({ ...asset, waiver_expires: "2027-04-19" }, [30], "2027-04-20")?.threshold,
    ).toBe(30);
  });
  it("does not infer support from unknown dates", () => {
    expect(milestone({ ...asset, eol_date: null }, [180, 0], "2027-04-20")).toBeNull();
  });
  it("limits explicit monitoring to 200 assets", () => {
    expect(
      settingsSchema.safeParse({
        channel: "slack",
        active: true,
        thresholds: [30],
        assets: Array(201).fill(asset),
      }).success,
    ).toBe(false);
    expect(
      settingsSchema.safeParse({
        channel: "slack",
        active: true,
        thresholds: [30],
        assets: Array(200).fill(asset),
      }).success,
    ).toBe(true);
  });
  it("rejects nonexistent calendar dates", () => {
    expect(
      settingsSchema.safeParse({
        channel: "slack",
        active: true,
        thresholds: [30],
        assets: [{ ...asset, eol_date: "2027-02-30" }],
      }).success,
    ).toBe(false);
  });
});

describe("Webhook safety", () => {
  for (const url of [
    "https://127.0.0.1/a",
    "https://localhost/a",
    "https://10.0.0.1/a",
    "https://[::1]/a",
    "https://hooks.slack.com.attacker.example/services/T/B/token",
    "http://hooks.slack.com/services/T/B/token",
    "https://user:pass@hooks.slack.com/services/T/B/token",
    "https://hooks.slack.com:444/services/T/B/token",
  ])
    it(`rejects unsafe destination ${url}`, () =>
      expect(() => validateWebhook(url, "slack")).toThrow());
  it("accepts official Slack paths", () =>
    expect(validateWebhook("https://hooks.slack.com/services/T/B/token", "slack").hostname).toBe(
      "hooks.slack.com",
    ));
  it("requires channel matching", () =>
    expect(() => validateWebhook("https://hooks.slack.com/services/T/B/token", "teams")).toThrow());
  it("omits private identity and blocks Discord mentions", () => {
    const payload = webhookPayload("discord", { ...asset, asset_key: "private-host" }, 30);
    expect(JSON.stringify(payload)).not.toContain("private-host");
    expect(payload).toHaveProperty("allowed_mentions", { parse: [] });
  });
  it("formats Teams Adaptive Cards", () =>
    expect(webhookPayload("teams", asset)).toHaveProperty("attachments"));
});

describe("Encrypted delivery", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });
  it("encrypts webhook tokens and decrypts only with the correct key", async () => {
    vi.stubEnv("ALERT_WEBHOOK_ENCRYPTION_KEY", "test-only-encryption-key");
    const url = "https://hooks.slack.com/services/T/B/token";
    const encrypted = await encryptWebhook(url);
    expect(encrypted).not.toContain("token");
    expect(await decryptWebhook(encrypted)).toBe(url);
    vi.stubEnv("ALERT_WEBHOOK_ENCRYPTION_KEY", "other-test-key");
    await expect(decryptWebhook(encrypted)).rejects.toThrow();
  });
  it("sends a test with redirect blocking and reports provider failures", async () => {
    vi.stubEnv("ALERT_WEBHOOK_ENCRYPTION_KEY", "test-only-encryption-key");
    const mocked = vi.fn().mockResolvedValue(new Response("", { status: 200 }));
    vi.stubGlobal("fetch", mocked);
    const encrypted = await encryptWebhook("https://hooks.slack.com/services/T/B/token");
    await sendWebhook(encrypted, "slack");
    expect(mocked.mock.calls[0]?.[1]).toMatchObject({ method: "POST", redirect: "error" });
    expect(JSON.parse(mocked.mock.calls[0]?.[1].body)).toHaveProperty(
      "text",
      "endoflife.tech: webhook test\nNotification channel connected.",
    );
    mocked.mockResolvedValue(new Response("", { status: 429 }));
    await expect(sendWebhook(encrypted, "slack")).rejects.toThrow("HTTP 429");
  });
});
