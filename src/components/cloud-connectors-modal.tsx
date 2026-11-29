import { useEffect, useState } from "react";
import {
  Check,
  Cloud,
  Copy,
  KeyRound,
  Plus,
  RefreshCw,
  Server,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  generateConnectorSyncScript,
  SAMPLE_AWS_SSM_PAYLOAD,
  SAMPLE_AZURE_ARG_PAYLOAD,
  SAMPLE_SERVICENOW_CMDB_PAYLOAD,
  type CloudConnectorProvider,
} from "@/lib/cloud-connectors";
import {
  createFleetIngestToken,
  listFleetIngestTokens,
  revokeFleetIngestToken,
} from "@/lib/fleet-ingest.functions";
import type { FleetInventory } from "@/lib/fleets";
import { SITE_URL } from "@/lib/seo";

const PROVIDERS: Array<{
  id: CloudConnectorProvider;
  label: string;
  subtitle: string;
}> = [
  {
    id: "AWS-SSM",
    label: "AWS Systems Manager",
    subtitle: "EC2 & Hybrid Node Application Inventory (AWS:Application)",
  },
  {
    id: "Azure-ARG",
    label: "Azure Resource Graph",
    subtitle: "Azure VM Guest Configuration & AKS Runtime Queries",
  },
  {
    id: "GCP-CAI",
    label: "Google Cloud Asset Inventory",
    subtitle: "Compute Engine OSConfig & Container Package Inventory",
  },
  {
    id: "ServiceNow",
    label: "ServiceNow CMDB",
    subtitle: "Software Installations & Packages (cmdb_ci_spkg)",
  },
  {
    id: "Jira-Assets",
    label: "Jira Assets (Insight)",
    subtitle: "Atlassian JSM Software Runtime & Host Objects",
  },
];

interface IngestTokenRow {
  id: string;
  fleet_id: string;
  label: string;
  provider: string;
  token_prefix: string;
  last_used_at: string | null;
  last_ingested_count: number;
  created_at: string;
}

export function CloudConnectorsModal({
  fleets,
  isAuthenticated,
  onImportPayload,
}: {
  fleets: FleetInventory[];
  isAuthenticated: boolean;
  onImportPayload: (rawJson: string, sourceLabel: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [provider, setProvider] = useState<CloudConnectorProvider>("AWS-SSM");
  const [copied, setCopied] = useState<string | null>(null);

  const savedAccountFleets = fleets.filter((f) => !f.isSample && /^[0-9a-f-]{36}$/i.test(f.id));
  const [selectedFleetId, setSelectedFleetId] = useState<string>(savedAccountFleets[0]?.id ?? "");
  const [tokenLabel, setTokenLabel] = useState("Production Cloud Sync");
  const [tokens, setTokens] = useState<IngestTokenRow[]>([]);
  const [newlyCreatedSecret, setNewlyCreatedSecret] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!selectedFleetId && savedAccountFleets[0]?.id) {
      setSelectedFleetId(savedAccountFleets[0].id);
    }
  }, [savedAccountFleets, selectedFleetId]);

  useEffect(() => {
    if (!open || !isAuthenticated) return;
    let active = true;
    listFleetIngestTokens()
      .then((res) => {
        if (active) setTokens(res.tokens as IngestTokenRow[]);
      })
      .catch(() => {
        // Ignore if unauthenticated or migration pending in local dev
      });
    return () => {
      active = false;
    };
  }, [open, isAuthenticated]);

  const ingestUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/api/v1/fleets/ingest`
      : `${SITE_URL}/api/v1/fleets/ingest`;

  const syncScript = generateConnectorSyncScript(
    provider,
    ingestUrl,
    newlyCreatedSecret || "eol_ing_YOUR_FLEET_TOKEN",
  );

  const handleCopy = (key: string, value: string, label: string) => {
    navigator.clipboard.writeText(value);
    setCopied(key);
    toast.success(`Copied ${label} to clipboard.`);
    setTimeout(() => setCopied(null), 2000);
  };

  const handleCreateToken = async () => {
    if (!selectedFleetId) {
      toast.error("Save a custom fleet to your account first to issue an ingest token.");
      return;
    }
    setBusy(true);
    try {
      const res = await createFleetIngestToken({
        data: {
          fleetId: selectedFleetId,
          label: tokenLabel.trim() || `${provider} Sync`,
          provider,
        },
      });
      setTokens((prev) => [res.token as IngestTokenRow, ...prev]);
      setNewlyCreatedSecret(res.rawToken);
      toast.success("Generated fleet ingest token. Copy it now—it will not be shown again.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not generate ingest token.");
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeToken = async (tokenId: string) => {
    setBusy(true);
    try {
      await revokeFleetIngestToken({ data: { tokenId } });
      setTokens((prev) => prev.filter((t) => t.id !== tokenId));
      toast.success("Revoked fleet ingest token.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not revoke token.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5 text-xs h-8">
          <Cloud className="size-3.5 text-sky-600 dark:text-sky-400" />
          Cloud &amp; CMDB Sync
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Cloud className="size-5 text-sky-600 dark:text-sky-400" />
            Direct Cloud &amp; ITSM CMDB Connectors
          </DialogTitle>
          <DialogDescription>
            Continuously sync live runtime packages from AWS Systems Manager, Azure Resource Graph,
            GCP Asset Inventory, ServiceNow CMDB, or Jira Assets using zero-trust push tokens or
            direct JSON exports.
          </DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="automation" className="mt-1">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="automation" className="text-xs">
              Continuous Push Scripts
            </TabsTrigger>
            <TabsTrigger value="tokens" className="text-xs">
              <KeyRound className="mr-1 size-3" /> Ingest API Tokens
            </TabsTrigger>
            <TabsTrigger value="quickstart" className="text-xs">
              1-Click Sample Payloads
            </TabsTrigger>
          </TabsList>

          <TabsContent value="automation" className="space-y-3.5 mt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Cloud / ITSM Source Platform
                </label>
                <Select
                  value={provider}
                  onValueChange={(v) => setProvider(v as CloudConnectorProvider)}
                >
                  <SelectTrigger className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PROVIDERS.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Ingest Webhook Endpoint
                </label>
                <div className="flex items-center gap-1.5">
                  <Input readOnly value={ingestUrl} className="h-8 text-xs font-mono bg-muted/40" />
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 px-2.5 shrink-0"
                    onClick={() => handleCopy("url", ingestUrl, "ingest URL")}
                  >
                    {copied === "url" ? (
                      <Check className="size-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="size-3.5" />
                    )}
                  </Button>
                </div>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-muted/20 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-foreground">{syncScript.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {PROVIDERS.find((p) => p.id === provider)?.subtitle}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-xs gap-1"
                  onClick={() => handleCopy("script", syncScript.code, `${provider} sync script`)}
                >
                  {copied === "script" ? (
                    <Check className="size-3 text-emerald-600" />
                  ) : (
                    <Copy className="size-3" />
                  )}
                  Copy Script
                </Button>
              </div>
              <pre className="rounded-lg border border-border bg-zinc-950 text-zinc-100 p-3 text-xs font-mono overflow-x-auto leading-relaxed">
                {syncScript.code}
              </pre>
            </div>

            <p className="text-[11px] text-muted-foreground">
              <strong>Zero-Trust Security Posture:</strong> Push connectors keep cloud IAM roles and
              ServiceNow credentials inside your own boundary—only normalized package names and
              versions are transmitted over TLS.
            </p>
          </TabsContent>

          <TabsContent value="tokens" className="space-y-3.5 mt-3">
            {!isAuthenticated ? (
              <div className="rounded-lg border border-border bg-muted/30 p-4 text-xs space-y-2">
                <p className="font-semibold text-foreground">
                  Sign in to issue persistent Fleet Ingest Tokens
                </p>
                <p className="text-muted-foreground leading-relaxed">
                  Ingest tokens are SHA-256 hashed, owner-scoped credentials bound to a named
                  account fleet. You can still test all Cloud &amp; CMDB JSON formats immediately by
                  dragging files onto the Risk dashboard or using the{" "}
                  <strong>1-Click Sample Payloads</strong> tab.
                </p>
              </div>
            ) : savedAccountFleets.length === 0 ? (
              <div className="rounded-lg border border-amber-300/60 bg-amber-50/50 dark:bg-amber-950/30 p-4 text-xs space-y-1.5">
                <p className="font-semibold text-amber-900 dark:text-amber-200">
                  Save a Named Fleet First
                </p>
                <p className="text-amber-800/90 dark:text-amber-300/90">
                  Click <strong>Save Fleet</strong> in the Risk toolbar to create an account-backed
                  fleet (e.g., &ldquo;Production AWS EKS&rdquo;), then generate a scoped push token
                  for it here.
                </p>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-lg border border-border bg-muted/30 p-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase text-muted-foreground">
                      Target Fleet
                    </label>
                    <Select value={selectedFleetId} onValueChange={setSelectedFleetId}>
                      <SelectTrigger className="h-8 text-xs bg-background">
                        <SelectValue placeholder="Choose fleet" />
                      </SelectTrigger>
                      <SelectContent>
                        {savedAccountFleets.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold uppercase text-muted-foreground">
                      Token Label
                    </label>
                    <Input
                      value={tokenLabel}
                      onChange={(e) => setTokenLabel(e.target.value)}
                      placeholder="AWS EventBridge Prod"
                      className="h-8 text-xs bg-background"
                    />
                  </div>
                  <div className="flex items-end">
                    <Button
                      size="sm"
                      disabled={busy}
                      onClick={handleCreateToken}
                      className="h-8 w-full text-xs gap-1.5"
                    >
                      <Plus className="size-3.5" /> Generate Token
                    </Button>
                  </div>
                </div>

                {newlyCreatedSecret && (
                  <div className="rounded-lg border border-emerald-400/60 bg-emerald-50/70 dark:bg-emerald-950/40 p-3 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                        Copy Your New Ingest Bearer Token (Shown Once)
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={() =>
                          handleCopy("secret", newlyCreatedSecret, "ingest bearer token")
                        }
                      >
                        {copied === "secret" ? (
                          <Check className="size-3 text-emerald-600" />
                        ) : (
                          <Copy className="size-3" />
                        )}
                        Copy Token
                      </Button>
                    </div>
                    <code className="block rounded bg-zinc-950 text-emerald-300 px-2.5 py-1.5 text-xs font-mono break-all">
                      {newlyCreatedSecret}
                    </code>
                  </div>
                )}

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-foreground">Active Fleet Tokens</p>
                  {tokens.length === 0 ? (
                    <p className="text-xs text-muted-foreground py-3 text-center border border-dashed border-border rounded-lg">
                      No active ingest tokens issued yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-border rounded-lg border border-border">
                      {tokens.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-foreground">{t.label}</span>
                              <Badge variant="outline" className="text-[10px]">
                                {t.provider}
                              </Badge>
                              <code className="text-[11px] font-mono text-muted-foreground">
                                {t.token_prefix}…
                              </code>
                            </div>
                            <p className="text-[11px] text-muted-foreground">
                              {t.last_used_at
                                ? `Last push: ${new Date(t.last_used_at).toLocaleString()} (${t.last_ingested_count} assets)`
                                : "Never used"}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => handleRevokeToken(t.id)}
                            className="h-7 px-2 text-rose-600 hover:text-rose-700 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="quickstart" className="space-y-3 mt-3">
            <p className="text-xs text-muted-foreground">
              Test native Cloud &amp; CMDB ingestion immediately by loading a sample provider
              payload into the Risk inventory view, or drag-and-drop any exported JSON directly onto
              the dashboard.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="rounded-lg border border-border bg-card p-3 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-xs text-foreground">
                    <Server className="size-3.5 text-amber-600" /> AWS Systems Manager
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    EC2 <code className="font-mono">AWS:Application</code> node snapshot with
                    Node.js 18, Python 3.10, PostgreSQL 13, and OpenSSL 3.0.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full h-7 text-xs gap-1.5"
                  onClick={() => {
                    onImportPayload(SAMPLE_AWS_SSM_PAYLOAD, "AWS Systems Manager");
                    setOpen(false);
                  }}
                >
                  <Upload className="size-3" /> Load AWS SSM Sample
                </Button>
              </div>

              <div className="rounded-lg border border-border bg-card p-3 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-xs text-foreground">
                    <RefreshCw className="size-3.5 text-emerald-600" /> ServiceNow CMDB
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    ITSM <code className="font-mono">cmdb_ci_spkg</code> table export with Ubuntu
                    20.04, PHP 8.1, and Redis 7.2 CI records.
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full h-7 text-xs gap-1.5"
                  onClick={() => {
                    onImportPayload(SAMPLE_SERVICENOW_CMDB_PAYLOAD, "ServiceNow CMDB");
                    setOpen(false);
                  }}
                >
                  <Upload className="size-3" /> Load ServiceNow Sample
                </Button>
              </div>

              <div className="rounded-lg border border-border bg-card p-3 space-y-2 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5 font-semibold text-xs text-foreground">
                    <Cloud className="size-3.5 text-sky-600" /> Azure Resource Graph
                  </div>
                  <p className="text-[11px] text-muted-foreground mt-1">
                    Subscription resource query across AKS &amp; VM workloads (.NET 8.0, Python 3.8,
                    PostgreSQL 16).
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full h-7 text-xs gap-1.5"
                  onClick={() => {
                    onImportPayload(SAMPLE_AZURE_ARG_PAYLOAD, "Azure Resource Graph");
                    setOpen(false);
                  }}
                >
                  <Upload className="size-3" /> Load Azure ARG Sample
                </Button>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
