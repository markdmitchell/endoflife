import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { Bell, Loader2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ALERT_THRESHOLDS, monitoringAssets, type AlertSettingsInput } from "@/lib/alerts";
import {
  loadAlertSettings,
  saveAlertSettings,
  testAlertWebhook,
  removeAlertSettings,
} from "@/lib/alerts.functions";
import type { SbomParsedEnvironment } from "@/lib/sbom";

type Loaded = Awaited<ReturnType<typeof loadAlertSettings>>;
export function NotificationPreferences({
  environments,
  isSampleData,
  signedIn,
}: {
  environments: SbomParsedEnvironment[];
  isSampleData: boolean;
  signedIn: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [channel, setChannel] = useState<AlertSettingsInput["channel"]>("slack");
  const [webhook, setWebhook] = useState("");
  const [thresholds, setThresholds] = useState<number[]>([180, 90, 60, 30, 0]);
  const [active, setActive] = useState(true);
  const [replace, setReplace] = useState(false);
  const load = useServerFn(loadAlertSettings);
  const save = useServerFn(saveAlertSettings);
  const test = useServerFn(testAlertWebhook);
  const remove = useServerFn(removeAlertSettings);

  useEffect(() => {
    if (!open || !signedIn) {
      setLoaded(null);
      return;
    }
    let current = true;
    setLoading(true);
    setError("");
    setWebhook("");
    setReplace(false);
    load()
      .then((result) => {
        if (!current) return;
        setLoaded(result);
        const sub = result.subscription;
        if (sub) {
          if (sub.channel === "slack" || sub.channel === "teams" || sub.channel === "discord")
            setChannel(sub.channel);
          setThresholds(sub.thresholds);
          setActive(sub.is_active);
        } else {
          setChannel("slack");
          setThresholds([180, 90, 60, 30, 0]);
          setActive(true);
        }
      })
      .catch(() => {
        if (current)
          setError("Notification preferences could not be loaded. Close and reopen to retry.");
      })
      .finally(() => {
        if (current) setLoading(false);
      });
    return () => {
      current = false;
    };
  }, [open, signedIn, load]);

  async function perform(kind: "save" | "test" | "remove") {
    setBusy(true);
    setError("");
    try {
      if (kind === "save") {
        await save({
          data: {
            channel,
            ...(webhook ? { webhook } : {}),
            thresholds,
            active,
            ...(replace ? { assets: monitoringAssets(environments) } : {}),
          },
        });
        setWebhook("");
        setReplace(false);
        toast.success("Notification preferences saved.");
      } else if (kind === "test") {
        await test();
        toast.success("Test notification sent.");
      } else {
        await remove();
        toast.success("Monitoring and delivery history removed.");
      }
      setLoaded(await load());
    } catch (e) {
      setError(e instanceof Error ? e.message : "The notification request failed.");
    } finally {
      setBusy(false);
    }
  }
  const sub = loaded?.subscription;
  const count = Array.isArray(sub?.assets) ? sub.assets.length : 0;
  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Bell className="mr-1.5 size-4" /> Notifications
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>EOL notification preferences</DialogTitle>
            <DialogDescription>Milestones, monitored inventory, and team channel</DialogDescription>
          </DialogHeader>
          {!signedIn ? (
            <Button asChild>
              <Link to="/auth">Sign in to configure notifications</Link>
            </Button>
          ) : loading ? (
            <div className="flex items-center gap-2 text-muted-foreground">
              <Loader2 className="size-4 animate-spin" /> Loading preferences
            </div>
          ) : (
            <div className="space-y-5">
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              {loaded && (
                <>
                  <div className="flex items-center justify-between">
                    <Label htmlFor="alerts-active">Alerts active</Label>
                    <Switch
                      id="alerts-active"
                      checked={active}
                      onCheckedChange={setActive}
                      disabled={busy}
                    />
                  </div>
                  <fieldset disabled={busy}>
                    <legend className="mb-2 text-sm font-medium">EOL milestones</legend>
                    <div className="flex flex-wrap gap-4">
                      {ALERT_THRESHOLDS.map((n) => (
                        <label key={n} className="flex items-center gap-2 text-sm">
                          <Checkbox
                            checked={thresholds.includes(n)}
                            onCheckedChange={(checked) =>
                              setThresholds((prev) =>
                                checked ? [...prev, n] : prev.filter((t) => t !== n),
                              )
                            }
                          />
                          {n === 0 ? "EOL now" : `${n} days`}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  <div className="space-y-2">
                    <Label htmlFor="alert-channel">Team channel</Label>
                    <Select
                      value={channel}
                      onValueChange={(value) => {
                        if (value === "slack" || value === "teams" || value === "discord")
                          setChannel(value);
                      }}
                      disabled={busy}
                    >
                      <SelectTrigger id="alert-channel">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="slack">Slack</SelectItem>
                        <SelectItem value="teams">Microsoft Teams</SelectItem>
                        <SelectItem value="discord">Discord</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="alert-webhook">
                      {sub ? "Replace webhook (optional)" : "Incoming webhook URL"}
                    </Label>
                    <Input
                      id="alert-webhook"
                      type="password"
                      autoComplete="off"
                      value={webhook}
                      onChange={(e) => setWebhook(e.target.value)}
                      placeholder="https://"
                      disabled={busy}
                    />
                    {sub && (
                      <p className="text-xs text-muted-foreground">Connected: {sub.webhook_host}</p>
                    )}
                  </div>
                  <div className="border-y border-border py-4 space-y-3">
                    <p className="text-sm font-medium">{count} monitored assets</p>
                    {!isSampleData ? (
                      <label className="flex items-start gap-2 text-sm">
                        <Checkbox
                          checked={replace}
                          onCheckedChange={(value) => setReplace(value === true)}
                          disabled={busy || environments.length > 200}
                        />
                        <span>
                          Save current inventory for alerts ({environments.length} assets). Replace
                          the previous monitored inventory.
                        </span>
                      </label>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Demo assets are not monitored.
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Saved: asset identity, product, version, EOL date, and waiver expiry. Team
                      notifications exclude environment labels. Dates and waivers reflect the last
                      saved inventory.
                    </p>
                    <p className="text-xs text-muted-foreground">
                      Hourly checks. Remediated assets and unexpired waivers are suppressed. Each
                      milestone is sent once; failed deliveries retry up to three times. Large
                      queues may take longer.
                    </p>
                    {environments.length > 200 && (
                      <p className="text-sm text-destructive">
                        Monitoring supports up to 200 assets.
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button
                      onClick={() => void perform("save")}
                      disabled={
                        busy || thresholds.length === 0 || (!sub && !replace) || (!sub && !webhook)
                      }
                    >
                      {busy && <Loader2 className="mr-2 size-4 animate-spin" />}Save preferences
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => void perform("test")}
                      disabled={busy || !sub || Boolean(webhook) || channel !== sub.channel}
                    >
                      <Send className="mr-2 size-4" />
                      Send test
                    </Button>
                    {sub && (
                      <Button
                        variant="ghost"
                        onClick={() => {
                          if (window.confirm("Remove monitored inventory and delivery history?"))
                            void perform("remove");
                        }}
                        disabled={busy}
                      >
                        <Trash2 className="mr-2 size-4" />
                        Remove monitoring
                      </Button>
                    )}
                  </div>
                  <section className="border-t border-border pt-4">
                    <h3 className="mb-3 text-sm font-semibold">Recent deliveries</h3>
                    {loaded.history.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No deliveries yet.</p>
                    ) : (
                      <ul className="divide-y divide-border">
                        {loaded.history.map((entry) => (
                          <li key={entry.id} className="py-3 text-sm">
                            <div className="flex flex-wrap justify-between gap-2">
                              <span className="font-medium break-words">
                                {entry.product} {entry.version}
                              </span>
                              <span
                                className={
                                  entry.status === "failed"
                                    ? "text-destructive"
                                    : "text-muted-foreground"
                                }
                              >
                                {entry.status}
                              </span>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {entry.channel} ·{" "}
                              {entry.threshold_hit === 0
                                ? "EOL now"
                                : `${entry.threshold_hit} days`}{" "}
                              ·{" "}
                              {new Date(
                                entry.delivered_at ?? entry.created_at,
                              ).toLocaleDateString()}
                            </p>
                            {entry.error && (
                              <p className="mt-1 text-xs text-destructive">{entry.error}</p>
                            )}
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                  <p className="text-xs text-muted-foreground">
                    Email alerts await sender setup. Custom webhook endpoints are not supported.
                  </p>
                </>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
