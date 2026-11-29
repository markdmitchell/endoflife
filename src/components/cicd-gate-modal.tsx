import { useState, useMemo } from "react";
import {
  Check,
  Copy,
  Download,
  Play,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CatalogProduct } from "@/lib/catalog";
import {
  evaluateAuditComponents,
  extractManifestComponents,
  generateGitHubWorkflowYaml,
} from "@/lib/cicd-audit";
import { downloadFile } from "@/lib/vex-export";

const SAMPLE_DOCKERFILE = `FROM node:18-alpine3.18 AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM python:3.12-bookworm AS runner
EXPOSE 8080`;

export function CicdGateModal({ catalog = [] }: { catalog?: CatalogProduct[] }) {
  const [open, setOpen] = useState(false);
  const [manifestPath, setManifestPath] = useState("Dockerfile");
  const [minDays, setMinDays] = useState("30");
  const [enforcement, setEnforcement] = useState<"blocking" | "warning">("blocking");
  const [copiedTab, setCopiedTab] = useState<string | null>(null);

  const [playgroundInput, setPlaygroundInput] = useState(SAMPLE_DOCKERFILE);
  const [playgroundFilename, setPlaygroundFilename] = useState("Dockerfile");

  const minDaysNum = Number.parseInt(minDays, 10) || 30;
  const allowEol = enforcement === "warning";

  const workflowYaml = useMemo(
    () =>
      generateGitHubWorkflowYaml({
        manifestPath,
        minDaysToEol: minDaysNum,
        allowEol,
      }),
    [manifestPath, minDaysNum, allowEol],
  );

  const cliSnippet = useMemo(() => {
    const flags = [
      `--min-days ${minDaysNum}`,
      "--api-url https://endoflife.tech",
      ...(allowEol ? ["--allow-eol"] : []),
    ].join(" ");
    return `npx --yes github:markdmitchell/endoflife "${manifestPath}" ${flags}`;
  }, [manifestPath, minDaysNum, allowEol]);

  const curlSnippet = useMemo(
    () => `curl -sS -X POST "https://endoflife.tech/api/v1/audit?strictStatus=true" \\
  -H "Content-Type: application/json" \\
  -d '{
    "filename": "${manifestPath}",
    "manifestContent": "FROM node:18-alpine3.18",
    "policy": { "minDaysToEol": ${minDaysNum}, "failOnEol": ${!allowEol}, "failOnKev": true }
  }'`,
    [manifestPath, minDaysNum, allowEol],
  );

  const simulationResult = useMemo(() => {
    try {
      const parsed = extractManifestComponents(playgroundInput, playgroundFilename);
      return {
        error: null,
        report: evaluateAuditComponents(parsed.components, {
          catalog,
          detectedFormat: parsed.format,
          policy: {
            minDaysToEol: minDaysNum,
            failOnEol: !allowEol,
            failOnApproaching: !allowEol,
            failOnKev: !allowEol,
          },
        }),
      };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : "Could not parse manifest",
        report: null,
      };
    }
  }, [playgroundInput, playgroundFilename, catalog, minDaysNum, allowEol]);

  const handleCopy = (key: string, text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedTab(key);
    toast.success(`Copied ${label} to clipboard.`);
    setTimeout(() => setCopiedTab(null), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 text-xs h-8">
          <Workflow className="size-3.5 text-indigo-600 dark:text-indigo-400" />
          CI/CD Gate
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Workflow className="size-5 text-indigo-600 dark:text-indigo-400" />
            CI/CD Lifecycle Quality Gate &amp; GitHub Action
          </DialogTitle>
          <DialogDescription>
            Shift software currency governance left. Block unsupported runtimes, approaching EOL
            packages, and active CISA KEV exploits directly inside pull requests and container
            builds.
          </DialogDescription>
        </DialogHeader>

        {/* Policy Configurator */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-border bg-muted/30 p-3.5">
          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Target Manifest / SBOM
            </label>
            <Input
              value={manifestPath}
              onChange={(e) => setManifestPath(e.target.value)}
              placeholder="package.json or Dockerfile"
              className="h-8 text-xs font-mono bg-background"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              EOL Horizon Threshold
            </label>
            <Select value={minDays} onValueChange={setMinDays}>
              <SelectTrigger className="h-8 text-xs bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Fail only when already EOL (0 days)</SelectItem>
                <SelectItem value="30">Within 30 days of EOL (Recommended)</SelectItem>
                <SelectItem value="60">Within 60 days of EOL</SelectItem>
                <SelectItem value="90">Within 90 days of EOL</SelectItem>
                <SelectItem value="180">Within 180 days of EOL (Strict)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Gate Enforcement Mode
            </label>
            <Select
              value={enforcement}
              onValueChange={(v) => setEnforcement(v as "blocking" | "warning")}
            >
              <SelectTrigger className="h-8 text-xs bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="blocking">Blocking (Exit Code 1 on Violation)</SelectItem>
                <SelectItem value="warning">Audit / Warning Only (Exit Code 0)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Tabs defaultValue="github-action" className="mt-1">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="github-action" className="text-xs">
              GitHub Action (.yml)
            </TabsTrigger>
            <TabsTrigger value="cli-api" className="text-xs">
              CLI &amp; REST Audit API
            </TabsTrigger>
            <TabsTrigger value="simulator" className="text-xs">
              <Play className="mr-1 size-3" /> Live Gate Simulator
            </TabsTrigger>
          </TabsList>

          <TabsContent value="github-action" className="space-y-3 mt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-muted-foreground font-mono">
                .github/workflows/eol-quality-gate.yml
              </span>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1.5"
                  onClick={() => handleCopy("gh", workflowYaml, "GitHub Action workflow")}
                >
                  {copiedTab === "gh" ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  Copy YAML
                </Button>
                <Button
                  size="sm"
                  className="h-7 text-xs gap-1.5"
                  onClick={() => {
                    downloadFile(workflowYaml, "eol-quality-gate.yml", "text/yaml");
                    toast.success("Downloaded eol-quality-gate.yml");
                  }}
                >
                  <Download className="size-3" /> Download Workflow
                </Button>
              </div>
            </div>
            <pre className="rounded-lg border border-border bg-zinc-950 text-zinc-100 p-3.5 text-xs font-mono overflow-x-auto leading-relaxed">
              {workflowYaml}
            </pre>
            <p className="text-[11px] text-muted-foreground">
              Automatically publishes a formatted Markdown compliance summary table to{" "}
              <code className="rounded bg-muted px-1 py-0.5 font-mono">$GITHUB_STEP_SUMMARY</code>{" "}
              on every pull request.
            </p>
          </TabsContent>

          <TabsContent value="cli-api" className="space-y-4 mt-3">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold flex items-center gap-1.5">
                  <Terminal className="size-3.5 text-primary" /> Zero-Install CLI Gate (GitLab CI,
                  Jenkins, CircleCI)
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={() => handleCopy("cli", cliSnippet, "CLI command")}
                >
                  {copiedTab === "cli" ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  Copy
                </Button>
              </div>
              <pre className="rounded-lg border border-border bg-zinc-950 text-zinc-100 p-3 text-xs font-mono overflow-x-auto">
                {cliSnippet}
              </pre>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold">
                  Direct HTTP Endpoint (<code className="font-mono">POST /api/v1/audit</code>)
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={() => handleCopy("curl", curlSnippet, "cURL snippet")}
                >
                  {copiedTab === "curl" ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  Copy
                </Button>
              </div>
              <pre className="rounded-lg border border-border bg-zinc-950 text-zinc-100 p-3 text-xs font-mono overflow-x-auto leading-relaxed">
                {curlSnippet}
              </pre>
            </div>
          </TabsContent>

          <TabsContent value="simulator" className="space-y-3 mt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-medium text-muted-foreground">Load preset:</span>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 text-[11px] px-2"
                  onClick={() => {
                    setPlaygroundFilename("Dockerfile");
                    setPlaygroundInput(SAMPLE_DOCKERFILE);
                  }}
                >
                  Dockerfile
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 text-[11px] px-2"
                  onClick={() => {
                    setPlaygroundFilename("package.json");
                    setPlaygroundInput(
                      JSON.stringify(
                        {
                          name: "checkout-service",
                          engines: { node: "20.12.0" },
                          dependencies: { next: "^14.2.5", react: "^18.3.1" },
                        },
                        null,
                        2,
                      ),
                    );
                  }}
                >
                  package.json
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-6 text-[11px] px-2"
                  onClick={() => {
                    setPlaygroundFilename("requirements.txt");
                    setPlaygroundInput("django==4.2.15\nopenssl==1.1.1w");
                  }}
                >
                  requirements.txt
                </Button>
              </div>
              <span className="text-[11px] text-muted-foreground font-mono">
                Format: {simulationResult.report?.detectedFormat ?? playgroundFilename}
              </span>
            </div>

            <Textarea
              value={playgroundInput}
              onChange={(e) => setPlaygroundInput(e.target.value)}
              rows={5}
              className="font-mono text-xs"
            />

            {simulationResult.error ? (
              <div className="rounded-lg border border-rose-300 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300">
                {simulationResult.error}
              </div>
            ) : simulationResult.report ? (
              <div className="rounded-lg border border-border bg-card p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {simulationResult.report.pass ? (
                      <Badge className="bg-emerald-600 hover:bg-emerald-600 text-white gap-1">
                        <ShieldCheck className="size-3" /> EXIT 0 · GATE PASSED
                      </Badge>
                    ) : (
                      <Badge variant="destructive" className="gap-1">
                        <ShieldAlert className="size-3" /> EXIT 1 · GATE FAILED
                      </Badge>
                    )}
                    <span className="text-xs text-muted-foreground">
                      {simulationResult.report.summary.violations} policy violation(s) across{" "}
                      {simulationResult.report.totalComponents} component(s)
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-border text-[11px] text-muted-foreground">
                      <tr>
                        <th className="py-1.5 pr-3">Component</th>
                        <th className="py-1.5 pr-3">Version</th>
                        <th className="py-1.5 pr-3">Status</th>
                        <th className="py-1.5 pr-3">EOL Date</th>
                        <th className="py-1.5">Recommended Target</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60 font-mono text-[11px]">
                      {simulationResult.report.components.map((c, idx) => (
                        <tr key={`${c.name}-${idx}`}>
                          <td className="py-1.5 pr-3 font-semibold text-foreground">{c.name}</td>
                          <td className="py-1.5 pr-3">{c.version}</td>
                          <td className="py-1.5 pr-3 font-sans">
                            {c.status === "END_OF_LIFE" ? (
                              <span className="text-rose-600 dark:text-rose-400 font-semibold">
                                End of Life {c.hasCisaKev ? "· 🚨 KEV" : ""}
                              </span>
                            ) : c.status === "APPROACHING_EOL" ? (
                              <span className="text-amber-600 dark:text-amber-400 font-semibold">
                                Approaching ({c.daysToEol}d)
                              </span>
                            ) : (
                              <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                                Supported
                              </span>
                            )}
                          </td>
                          <td className="py-1.5 pr-3 text-muted-foreground">
                            {c.eolDate ?? "Active"}
                          </td>
                          <td className="py-1.5 font-sans text-muted-foreground">
                            {c.recommendedUpgrade}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
