import { describe, expect, it } from "vitest";
import {
  evaluateAuditComponents,
  extractManifestComponents,
  generateGitHubWorkflowYaml,
} from "@/lib/cicd-audit";
import { handlePostAudit } from "@/lib/cicd-audit.server";

describe("CI/CD Quality Gate & Manifest Auditor", () => {
  it("extracts base runtimes and secondary OS tags from multi-stage Dockerfiles", () => {
    const dockerfile = `
      FROM node:18-alpine3.18 AS build
      WORKDIR /app
      FROM python:3.12-bookworm AS runtime
    `;
    const parsed = extractManifestComponents(dockerfile, "Dockerfile");
    expect(parsed.format).toBe("Dockerfile");
    expect(parsed.components).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "node", version: "18" }),
        expect.objectContaining({ name: "alpine", version: "3.18" }),
        expect.objectContaining({ name: "python", version: "3.12" }),
        expect.objectContaining({ name: "debian", version: "12" }),
      ]),
    );
  });

  it("extracts engines and runtime dependencies from package.json", () => {
    const pkgJson = JSON.stringify({
      name: "web-portal",
      engines: { node: ">=20.11.0" },
      dependencies: {
        next: "^14.2.3",
        react: "~18.3.1",
      },
    });
    const parsed = extractManifestComponents(pkgJson, "package.json");
    expect(parsed.format).toBe("package.json");
    expect(parsed.components).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "nodejs", version: "20.11.0" }),
        expect.objectContaining({ name: "next", version: "14.2.3" }),
        expect.objectContaining({ name: "react", version: "18.3.1" }),
      ]),
    );
  });

  it("extracts pinned packages from requirements.txt and go.mod", () => {
    const reqs = extractManifestComponents(
      "django==4.2.16 # LTS\nopenssl>=1.1.1w\n",
      "requirements.txt",
    );
    expect(reqs.format).toBe("requirements.txt");
    expect(reqs.components).toHaveLength(2);

    const gomod = extractManifestComponents(
      "module github.com/acme/service\n\ngo 1.22.4\n",
      "go.mod",
    );
    expect(gomod.format).toBe("go.mod");
    expect(gomod.components[0]).toMatchObject({ name: "go", version: "1.22.4" });
  });

  it("enforces configurable minDaysToEol horizon thresholds accurately", () => {
    // Simulated clock: 2026-10-25 (.NET 8.0 EOL is 2026-11-10 => 16 days away, no CISA KEV)
    const simNow = new Date("2026-10-25T00:00:00Z").getTime();

    const strictReport = evaluateAuditComponents([{ name: "dotnet", version: "8.0.10" }], {
      nowMs: simNow,
      policy: { minDaysToEol: 30, failOnApproaching: true },
    });
    expect(strictReport.pass).toBe(false);
    expect(strictReport.exitCode).toBe(1);
    expect(strictReport.components[0]?.status).toBe("APPROACHING_EOL");
    expect(strictReport.components[0]?.daysToEol).toBe(16);

    const relaxedReport = evaluateAuditComponents([{ name: "dotnet", version: "8.0.10" }], {
      nowMs: simNow,
      policy: { minDaysToEol: 7, failOnApproaching: true },
    });
    expect(relaxedReport.pass).toBe(true);
    expect(relaxedReport.exitCode).toBe(0);
  });

  it("generates GitHub workflow YAML with configured horizon flags", () => {
    const yaml = generateGitHubWorkflowYaml({
      manifestPath: "Dockerfile",
      minDaysToEol: 60,
    });
    expect(yaml).toContain('npx --yes github:markdmitchell/endoflife "Dockerfile" --min-days 60');
    expect(yaml).toContain("--github-summary");
  });

  it("serves POST /api/v1/audit with strictStatus HTTP 422 on policy failure", async () => {
    const req = new Request("https://endoflife.tech/api/v1/audit?strictStatus=true", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filename: "Dockerfile",
        manifestContent: "FROM node:18-alpine3.18",
        policy: { minDaysToEol: 30 },
      }),
    });

    const res = await handlePostAudit(req);
    expect(res.status).toBe(422);
    const body = await res.json();
    expect(body.pass).toBe(false);
    expect(body.exitCode).toBe(1);
    expect(body.detectedFormat).toBe("Dockerfile");
    expect(body.markdownSummary).toContain("GATE FAILED");
  });
});
