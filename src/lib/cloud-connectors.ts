/**
 * Direct Cloud & ITSM CMDB Inventory Connectors
 *
 * Parses runtime & OS package inventories exported or pushed from:
 *   • AWS Systems Manager Inventory (`AWS:Application`)
 *   • Azure Resource Graph (`Resources` / VM & AKS inventory queries)
 *   • Google Cloud Asset Inventory (`OSInventory` / Compute instances)
 *   • ServiceNow CMDB (`cmdb_ci_spkg` / `cmdb_sam_sw_install`)
 *   • Jira Service Management Assets / Insight (`objectEntries`)
 */

export type CloudConnectorProvider =
  "AWS-SSM" | "Azure-ARG" | "GCP-CAI" | "ServiceNow" | "Jira-Assets";

export interface ExtractedCloudAsset {
  name: string;
  version: string;
  environment?: string | undefined;
  owner?: string | undefined;
  description?: string | undefined;
}

export interface CloudInventoryExtraction {
  provider: CloudConnectorProvider;
  documentName: string;
  assets: ExtractedCloudAsset[];
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val !== null && typeof val === "object" && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function pickString(obj: Record<string, unknown>, keys: string[]): string | undefined {
  for (const k of keys) {
    const v = obj[k];
    if (typeof v === "string" && v.trim().length > 0) return v.trim();
    if (typeof v === "number") return String(v);
    // ServiceNow reference field `{ display_value: "...", value: "..." }`
    const nested = asRecord(v);
    if (nested && typeof nested["display_value"] === "string" && nested["display_value"].trim()) {
      return nested["display_value"].trim();
    }
  }
  return undefined;
}

/**
 * Attempts to recognize and extract runtime assets from Cloud & CMDB JSON payloads.
 * Returns `null` if the JSON is not a recognized Cloud/CMDB format so callers can
 * continue checking standard CycloneDX/SPDX/Trivy SBOM schemas.
 */
export function tryExtractCloudOrCmdbInventory(
  jsonInput: unknown,
  defaultEnvironment?: string,
): CloudInventoryExtraction | null {
  const root = asRecord(jsonInput);
  if (!root) return null;

  // 1. AWS Systems Manager Inventory (`TypeName: "AWS:Application"` or `Entities[].Data["AWS:Application"]`)
  if (
    (typeof root["TypeName"] === "string" && root["TypeName"].startsWith("AWS:")) ||
    Array.isArray(root["Entities"])
  ) {
    const assets: ExtractedCloudAsset[] = [];
    const topInstance =
      pickString(root, ["InstanceId", "ResourceId"]) || defaultEnvironment || "AWS EC2 Fleet";

    if (Array.isArray(root["Entries"])) {
      for (const entry of root["Entries"]) {
        const rec = asRecord(entry);
        if (!rec) continue;
        const name = pickString(rec, ["Name", "PackageName", "Application"]);
        const version = pickString(rec, ["Version", "Release"]);
        if (name && version) {
          assets.push({
            name,
            version,
            environment: topInstance,
            owner: "AWS Systems Manager",
            description: pickString(rec, ["Publisher", "Architecture"]),
          });
        }
      }
    }

    if (Array.isArray(root["Entities"])) {
      for (const entity of root["Entities"]) {
        const entRec = asRecord(entity);
        if (!entRec) continue;
        const instanceId = pickString(entRec, ["Id"]) || topInstance;
        const dataRec = asRecord(entRec["Data"]);
        if (!dataRec) continue;

        for (const [typeKey, typeVal] of Object.entries(dataRec)) {
          if (!typeKey.startsWith("AWS:")) continue;
          const typeObj = asRecord(typeVal);
          const content = typeObj && Array.isArray(typeObj["Content"]) ? typeObj["Content"] : [];
          for (const item of content) {
            const rec = asRecord(item);
            if (!rec) continue;
            const name = pickString(rec, ["Name", "PackageName"]);
            const version = pickString(rec, ["Version"]);
            if (name && version) {
              assets.push({
                name,
                version,
                environment: defaultEnvironment || `AWS SSM (${instanceId})`,
                owner: "AWS Cloud Ops",
              });
            }
          }
        }
      }
    }

    return {
      provider: "AWS-SSM",
      documentName: `AWS Systems Manager (${topInstance})`,
      assets,
    };
  }

  // 2. ServiceNow CMDB (`result: [...]` from `/api/now/table/cmdb_ci_spkg` or `cmdb_sam_sw_install`)
  if (
    Array.isArray(root["result"]) &&
    (root["source"] === "servicenow" ||
      (root["result"] as unknown[]).some((item) => {
        const r = asRecord(item);
        return (
          r !== null &&
          ("sys_id" in r ||
            "sys_class_name" in r ||
            "installed_on" in r ||
            "u_environment" in r ||
            "software_model" in r)
        );
      }))
  ) {
    const assets: ExtractedCloudAsset[] = [];
    for (const row of root["result"] as unknown[]) {
      const rec = asRecord(row);
      if (!rec) continue;
      const name = pickString(rec, [
        "name",
        "display_name",
        "software_model",
        "package_name",
        "product",
      ]);
      const version = pickString(rec, ["version", "u_version", "edition"]);
      if (name && version) {
        assets.push({
          name,
          version,
          environment:
            pickString(rec, ["installed_on", "u_environment", "environment", "company"]) ||
            defaultEnvironment ||
            "ServiceNow CMDB Production",
          owner:
            pickString(rec, ["support_group", "owned_by", "assigned_to"]) || "ITSM Platform Ops",
        });
      }
    }

    return {
      provider: "ServiceNow",
      documentName: "ServiceNow CMDB Software Installations",
      assets,
    };
  }

  // 3. Azure Resource Graph (`data: [...]` with Azure resource fields or `provider: "azure-resource-graph"`)
  if (
    root["provider"] === "azure-resource-graph" ||
    (Array.isArray(root["data"]) &&
      ("totalRecords" in root ||
        "count" in root ||
        (root["data"] as unknown[]).some((item) => {
          const r = asRecord(item);
          return (
            r !== null &&
            ("subscriptionId" in r || "resourceGroup" in r || "vmName" in r || "tenantId" in r)
          );
        })))
  ) {
    const assets: ExtractedCloudAsset[] = [];
    const rows = Array.isArray(root["data"]) ? (root["data"] as unknown[]) : [];
    for (const row of rows) {
      const rec = asRecord(row);
      if (!rec) continue;
      const name = pickString(rec, [
        "softwareName",
        "packageName",
        "publisher",
        "runtime",
        "osName",
        "sku",
        "name",
      ]);
      const version = pickString(rec, [
        "version",
        "softwareVersion",
        "osVersion",
        "runtimeVersion",
      ]);
      if (name && version) {
        const rg = pickString(rec, ["resourceGroup", "vmName", "clusterName"]);
        assets.push({
          name,
          version,
          environment: rg ? `Azure (${rg})` : defaultEnvironment || "Azure Resource Graph",
          owner: "Azure Cloud Engineering",
        });
      }
    }

    return {
      provider: "Azure-ARG",
      documentName: "Azure Resource Graph Inventory",
      assets,
    };
  }

  // 4. Google Cloud Asset Inventory (`assets: [{ osInventory: ... }]`)
  if (
    Array.isArray(root["assets"]) &&
    (root["assets"] as unknown[]).some((a) => {
      const r = asRecord(a);
      return r !== null && ("osInventory" in r || "assetType" in r);
    })
  ) {
    const assets: ExtractedCloudAsset[] = [];
    for (const asset of root["assets"] as unknown[]) {
      const aRec = asRecord(asset);
      if (!aRec) continue;
      const resourceName =
        (pickString(aRec, ["name"]) || "").split("/").pop() ||
        defaultEnvironment ||
        "GCP Compute Instance";
      const osInv = asRecord(aRec["osInventory"]);
      if (!osInv) continue;

      const osInfo = asRecord(osInv["osInfo"]);
      if (osInfo) {
        const shortName = pickString(osInfo, ["shortName", "longName"]);
        const ver = pickString(osInfo, ["version"]);
        if (shortName && ver) {
          assets.push({
            name: shortName,
            version: ver,
            environment: `GCP (${resourceName})`,
            owner: "GCP Infrastructure",
          });
        }
      }

      const items = asRecord(osInv["items"]);
      if (items) {
        for (const itemVal of Object.values(items)) {
          const itemRec = asRecord(itemVal);
          const pkgWrapper = itemRec ? asRecord(itemRec["installedPackage"]) : null;
          if (!pkgWrapper) continue;
          for (const pkgKind of [
            "aptPackage",
            "yumPackage",
            "zypperPackage",
            "cosPackage",
            "googetPackage",
          ]) {
            const pkg = asRecord(pkgWrapper[pkgKind]);
            if (!pkg) continue;
            const name = pickString(pkg, ["packageName"]);
            const version = pickString(pkg, ["version"]);
            if (name && version) {
              assets.push({
                name,
                version,
                environment: `GCP (${resourceName})`,
                owner: "GCP Infrastructure",
              });
            }
          }
        }
      }
    }

    return {
      provider: "GCP-CAI",
      documentName: "Google Cloud Asset OS Inventory",
      assets,
    };
  }

  // 5. Jira Service Management Assets / Insight (`objectEntries: [...]` or `jiraAssets: [...]`)
  if (Array.isArray(root["objectEntries"]) || Array.isArray(root["jiraAssets"])) {
    const assets: ExtractedCloudAsset[] = [];
    const entries = (root["objectEntries"] ?? root["jiraAssets"]) as unknown[];
    for (const entry of entries) {
      const rec = asRecord(entry);
      if (!rec) continue;

      let name = pickString(rec, ["software", "name", "label"]);
      let version = pickString(rec, ["version"]);
      let env = pickString(rec, ["environment", "host"]);

      if (Array.isArray(rec["attributes"])) {
        for (const attr of rec["attributes"] as unknown[]) {
          const attrRec = asRecord(attr);
          if (!attrRec) continue;
          const typeAttr = asRecord(attrRec["objectTypeAttribute"]);
          const attrName = (
            typeAttr ? pickString(typeAttr, ["name"]) : pickString(attrRec, ["name"])
          )?.toLowerCase();
          const vals = Array.isArray(attrRec["objectAttributeValues"])
            ? (attrRec["objectAttributeValues"] as unknown[])
            : [];
          const firstVal = vals.length > 0 ? asRecord(vals[0]) : null;
          const valStr = firstVal ? pickString(firstVal, ["displayValue", "value"]) : undefined;
          if (!attrName || !valStr) continue;
          if (attrName.includes("software") || attrName === "name" || attrName === "product") {
            name = valStr;
          } else if (attrName.includes("version")) {
            version = valStr;
          } else if (attrName.includes("env") || attrName.includes("host")) {
            env = valStr;
          }
        }
      }

      if (name && version) {
        assets.push({
          name,
          version,
          environment: env || defaultEnvironment || "Jira Assets CMDB",
          owner: "IT Asset Management",
        });
      }
    }

    return {
      provider: "Jira-Assets",
      documentName: "Jira Service Management Assets",
      assets,
    };
  }

  return null;
}

export const SAMPLE_AWS_SSM_PAYLOAD = JSON.stringify(
  {
    SchemaVersion: "1.0",
    TypeName: "AWS:Application",
    InstanceId: "i-08fa92c41e19prod",
    CaptureTime: "2026-11-28T18:00:00Z",
    Entries: [
      { Name: "nodejs", Version: "18.19.1", Publisher: "NodeSource", Architecture: "x86_64" },
      { Name: "python3", Version: "3.10.14", Publisher: "Ubuntu", Architecture: "x86_64" },
      { Name: "postgresql", Version: "13.16", Publisher: "PostgreSQL Global Dev Group" },
      { Name: "openssl", Version: "3.0.13", Publisher: "Canonical" },
    ],
  },
  null,
  2,
);

export const SAMPLE_SERVICENOW_CMDB_PAYLOAD = JSON.stringify(
  {
    result: [
      {
        sys_id: "9c573169c611228700193229fff72400",
        sys_class_name: "cmdb_ci_spkg",
        name: "Ubuntu",
        version: "20.04",
        installed_on: { display_value: "prod-k8s-worker-pool-01" },
        support_group: { display_value: "Linux Platform SRE" },
      },
      {
        sys_id: "8d621982c611228701829011ffa92111",
        sys_class_name: "cmdb_ci_spkg",
        name: "PHP",
        version: "8.1.29",
        installed_on: { display_value: "billing-portal-web" },
        support_group: { display_value: "Commerce Engineering" },
      },
      {
        sys_id: "7a114982c611228701829011ffa92999",
        sys_class_name: "cmdb_ci_spkg",
        name: "Redis",
        version: "7.2.5",
        installed_on: { display_value: "session-cache-primary" },
        support_group: { display_value: "Core Data Ops" },
      },
    ],
  },
  null,
  2,
);

export const SAMPLE_AZURE_ARG_PAYLOAD = JSON.stringify(
  {
    totalRecords: 3,
    count: 3,
    data: [
      {
        subscriptionId: "sub-prod-001",
        resourceGroup: "rg-aks-payments-eastus",
        softwareName: ".NET",
        version: "8.0.10",
      },
      {
        subscriptionId: "sub-prod-001",
        resourceGroup: "rg-legacy-batch-eastus",
        softwareName: "Python",
        version: "3.8.18",
      },
      {
        subscriptionId: "sub-prod-001",
        resourceGroup: "rg-postgres-flex",
        softwareName: "PostgreSQL",
        version: "16.4",
      },
    ],
  },
  null,
  2,
);

/**
 * Generates copy-paste continuous push synchronization scripts for each Cloud / CMDB provider.
 */
export function generateConnectorSyncScript(
  provider: CloudConnectorProvider,
  ingestUrl: string,
  tokenDisplay = "eol_ing_YOUR_FLEET_TOKEN",
): { language: string; title: string; code: string } {
  switch (provider) {
    case "AWS-SSM":
      return {
        language: "bash",
        title: "AWS CLI / EventBridge Lambda Cron",
        code: `# Pull live EC2 package inventory from AWS Systems Manager and push to endoflife.tech
aws ssm get-inventory --filters "Key=AWS:InstanceInformation.InstanceStatus,Values=Active" \\
  --result-attributes "TypeName=AWS:Application" --output json | \\
curl -sS -X POST "${ingestUrl}" \\
  -H "Authorization: Bearer ${tokenDisplay}" \\
  -H "Content-Type: application/json" \\
  --data-binary @-`,
      };

    case "Azure-ARG":
      return {
        language: "bash",
        title: "Azure CLI / Azure Automation Runbook",
        code: `# Query Azure Resource Graph VM & AKS runtime inventory and sync to endoflife.tech
az graph query -q "GuestConfigurationResources | project subscriptionId, resourceGroup, softwareName=name, version=properties.version" -o json | \\
curl -sS -X POST "${ingestUrl}" \\
  -H "Authorization: Bearer ${tokenDisplay}" \\
  -H "Content-Type: application/json" \\
  --data-binary @-`,
      };

    case "GCP-CAI":
      return {
        language: "bash",
        title: "gcloud Asset Inventory / Cloud Scheduler",
        code: `# Export Compute Engine OS Inventory from Google Cloud Asset Inventory
gcloud asset list --organization=YOUR_ORG_ID --content-type=os-inventory --format="json" | \\
jq '{ assets: . }' | \\
curl -sS -X POST "${ingestUrl}" \\
  -H "Authorization: Bearer ${tokenDisplay}" \\
  -H "Content-Type: application/json" \\
  --data-binary @-`,
      };

    case "ServiceNow":
      return {
        language: "javascript",
        title: "ServiceNow Scheduled Script Execution (cmdb_ci_spkg)",
        code: `// ServiceNow Scheduled Job: Sync installed software packages to endoflife.tech
(function executeSync() {
  var rows = [];
  var gr = new GlideRecord('cmdb_ci_spkg');
  gr.addNotNullQuery('version');
  gr.setLimit(500);
  gr.query();
  while (gr.next()) {
    rows.push({
      sys_id: gr.getUniqueValue(),
      sys_class_name: 'cmdb_ci_spkg',
      name: gr.getValue('name'),
      version: gr.getValue('version'),
      installed_on: { display_value: gr.getDisplayValue('installed_on') || 'ServiceNow CMDB' },
      support_group: { display_value: gr.getDisplayValue('support_group') || 'ITSM Ops' }
    });
  }
  var req = new sn_ws.RESTMessageV2();
  req.setEndpoint('${ingestUrl}');
  req.setHttpMethod('POST');
  req.setRequestHeader('Authorization', 'Bearer ${tokenDisplay}');
  req.setRequestHeader('Content-Type', 'application/json');
  req.setRequestBody(JSON.stringify({ result: rows }));
  req.execute();
})();`,
      };

    case "Jira-Assets":
      return {
        language: "bash",
        title: "Jira Service Management Assets Webhook / Sync",
        code: `# Export Jira Assets (Insight) software objects and push to endoflife.tech
curl -sS -u "$JIRA_EMAIL:$JIRA_API_TOKEN" \\
  "https://api.atlassian.com/jsm/assets/workspace/$WORKSPACE_ID/v1/object/aql" \\
  -H "Content-Type: application/json" \\
  -d '{"qlQuery": "objectType = \\"Software Runtime\\""}' | \\
curl -sS -X POST "${ingestUrl}" \\
  -H "Authorization: Bearer ${tokenDisplay}" \\
  -H "Content-Type: application/json" \\
  --data-binary @-`,
      };
  }
}
