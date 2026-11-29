import { describe, expect, it } from "vitest";
import {
  generateConnectorSyncScript,
  SAMPLE_AWS_SSM_PAYLOAD,
  SAMPLE_AZURE_ARG_PAYLOAD,
  SAMPLE_SERVICENOW_CMDB_PAYLOAD,
  tryExtractCloudOrCmdbInventory,
} from "@/lib/cloud-connectors";
import { parseSbom } from "@/lib/sbom";
import {
  extractBearerIngestToken,
  generateFleetIngestSecret,
  handlePostFleetIngest,
  sha256Hex,
} from "@/lib/fleet-ingest.server";

describe("Direct Cloud & CMDB Inventory Connectors", () => {
  it("parses AWS Systems Manager AWS:Application payloads through parseSbom", () => {
    const result = parseSbom(SAMPLE_AWS_SSM_PAYLOAD, []);
    expect(result.format).toBe("AWS-SSM");
    expect(result.matchedEnvironments.length).toBeGreaterThanOrEqual(3);
    expect(result.matchedEnvironments.some((e) => e.platform.toLowerCase().includes("node"))).toBe(
      true,
    );
    expect(result.matchedEnvironments[0]?.business_owner).toBe("AWS Systems Manager");
  });

  it("parses ServiceNow cmdb_ci_spkg records with display_value references", () => {
    const result = parseSbom(SAMPLE_SERVICENOW_CMDB_PAYLOAD, []);
    expect(result.format).toBe("ServiceNow");
    expect(result.matchedEnvironments.length).toBeGreaterThanOrEqual(2);
    const ubuntuAsset = result.matchedEnvironments.find((e) =>
      e.platform.toLowerCase().includes("ubuntu"),
    );
    expect(ubuntuAsset?.deployment_env).toBe("prod-k8s-worker-pool-01");
    expect(ubuntuAsset?.business_owner).toBe("Linux Platform SRE");
  });

  it("parses Azure Resource Graph query payloads", () => {
    const parsed = tryExtractCloudOrCmdbInventory(JSON.parse(SAMPLE_AZURE_ARG_PAYLOAD));
    expect(parsed).not.toBeNull();
    expect(parsed!.provider).toBe("Azure-ARG");
    expect(parsed!.assets).toHaveLength(3);
    expect(parsed!.assets[0]?.environment).toContain("rg-aks-payments-eastus");
  });

  it("parses Google Cloud Asset OSInventory and Jira Assets payloads", () => {
    const gcpPayload = {
      assets: [
        {
          name: "//compute.googleapis.com/projects/acme/zones/us-central1-a/instances/vm-prod-1",
          osInventory: {
            osInfo: { shortName: "debian", version: "11" },
            items: {
              "apt-python": {
                installedPackage: {
                  aptPackage: { packageName: "python3", version: "3.9.2" },
                },
              },
            },
          },
        },
      ],
    };
    const gcpRes = tryExtractCloudOrCmdbInventory(gcpPayload);
    expect(gcpRes?.provider).toBe("GCP-CAI");
    expect(gcpRes?.assets).toHaveLength(2);

    const jiraPayload = {
      objectEntries: [
        {
          attributes: [
            {
              objectTypeAttribute: { name: "Software" },
              objectAttributeValues: [{ displayValue: "PostgreSQL" }],
            },
            {
              objectTypeAttribute: { name: "Version" },
              objectAttributeValues: [{ displayValue: "12.18" }],
            },
            {
              objectTypeAttribute: { name: "Environment" },
              objectAttributeValues: [{ displayValue: "Core Ledger DB" }],
            },
          ],
        },
      ],
    };
    const jiraRes = tryExtractCloudOrCmdbInventory(jiraPayload);
    expect(jiraRes?.provider).toBe("Jira-Assets");
    expect(jiraRes?.assets[0]).toMatchObject({
      name: "PostgreSQL",
      version: "12.18",
      environment: "Core Ledger DB",
    });
  });

  it("generates SHA-256 hashed fleet ingest tokens and rejects unauthenticated requests", async () => {
    const secret = await generateFleetIngestSecret();
    expect(secret.rawToken).toMatch(/^eol_ing_[0-9a-f]{48}$/);
    expect(secret.tokenPrefix).toHaveLength(16);
    expect(secret.tokenSha256).toHaveLength(64);
    expect(await sha256Hex(secret.rawToken)).toBe(secret.tokenSha256);

    const req = new Request("https://endoflife.tech/api/v1/fleets/ingest", {
      method: "POST",
      headers: { Authorization: "Bearer invalid_token" },
      body: SAMPLE_AWS_SSM_PAYLOAD,
    });
    expect(extractBearerIngestToken(req)).toBe("invalid_token");

    const res = await handlePostFleetIngest(req);
    expect(res.status).toBe(401);
  });

  it("generates provider-specific sync automation scripts", () => {
    const sn = generateConnectorSyncScript(
      "ServiceNow",
      "https://endoflife.tech/api/v1/fleets/ingest",
      "eol_ing_demo",
    );
    expect(sn.code).toContain("sn_ws.RESTMessageV2");
    expect(sn.code).toContain("Bearer eol_ing_demo");
  });
});
