/**
 * RFC 5545 iCalendar (`.ics`) Deadline & Waiver Expiration Exporter
 *
 * Exports upcoming software End-of-Life milestones and risk waiver expiration
 * dates with 30-day and 7-day `VALARM` notifications for Outlook, Google Calendar,
 * and Apple Calendar.
 */

import type { SbomParsedEnvironment } from "./sbom";

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function toCompactUtcDate(isoDate: string): string | null {
  const m = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return `${m[1]}${m[2]}${m[3]}`;
}

function nextUtcDayCompact(isoDate: string): string | null {
  const m = isoDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) + 86_400_000;
  if (Number.isNaN(ms)) return null;
  return new Date(ms).toISOString().slice(0, 10).replace(/-/g, "");
}

function formatUtcTimestamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function deterministicEventUid(seed: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `eol-${(h >>> 0).toString(16).padStart(8, "0")}@endoflife.tech`;
}

export function generateFleetIcalCalendar(
  fleetName: string,
  environments: SbomParsedEnvironment[],
): string {
  const dtStamp = formatUtcTimestamp(new Date());
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//endoflife.tech//Enterprise Lifecycle Governance//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(`EOL Milestones - ${fleetName}`)}`,
    `X-WR-CALDESC:${escapeIcsText(`Software End-of-Life cutoffs and waiver expirations for ${fleetName}`)}`,
  ];

  for (const env of environments) {
    // 1. Software EOL Milestone Event
    if (env.eol_date) {
      const dtStart = toCompactUtcDate(env.eol_date);
      const dtEnd = nextUtcDayCompact(env.eol_date);
      if (dtStart && dtEnd) {
        const summary = `[EOL Cutoff] ${env.platform} ${env.version} (${env.deployment_env})`;
        const desc = [
          `Fleet: ${fleetName}`,
          `Workload: ${env.deployment_env}`,
          `Software: ${env.platform} ${env.version}`,
          `Owner: ${env.business_owner || "SecOps"}`,
          `Recommended Upgrade: ${env.target_upgrade_path}`,
          env.threatIntel?.hasCisaKev ? "WARNING: CISA KEV Active Exploitation Flagged" : "",
        ]
          .filter(Boolean)
          .join("\n");

        lines.push(
          "BEGIN:VEVENT",
          `UID:${deterministicEventUid(`eol:${fleetName}:${env.deployment_env}:${env.platform}:${env.version}:${env.eol_date}`)}`,
          `DTSTAMP:${dtStamp}`,
          `DTSTART;VALUE=DATE:${dtStart}`,
          `DTEND;VALUE=DATE:${dtEnd}`,
          `SUMMARY:${escapeIcsText(summary)}`,
          `DESCRIPTION:${escapeIcsText(desc)}`,
          "CATEGORIES:Software EOL,SecOps,Compliance",
          "BEGIN:VALARM",
          "TRIGGER:-P30D",
          "ACTION:DISPLAY",
          `DESCRIPTION:${escapeIcsText(`30 days until ${env.platform} ${env.version} reaches End of Life`)}`,
          "END:VALARM",
          "BEGIN:VALARM",
          "TRIGGER:-P7D",
          "ACTION:DISPLAY",
          `DESCRIPTION:${escapeIcsText(`7 days until ${env.platform} ${env.version} reaches End of Life`)}`,
          "END:VALARM",
          "END:VEVENT",
        );
      }
    }

    // 2. Risk Acceptance Waiver Expiration Event
    if (env.riskAccepted?.expiresAt) {
      const wStart = toCompactUtcDate(env.riskAccepted.expiresAt);
      const wEnd = nextUtcDayCompact(env.riskAccepted.expiresAt);
      if (wStart && wEnd) {
        const summary = `[Waiver Expires] ${env.platform} ${env.version} (${env.deployment_env})`;
        const desc = [
          `Risk Acceptance Exception Expiration`,
          `Fleet: ${fleetName}`,
          `Workload: ${env.deployment_env}`,
          `Approved By: ${env.riskAccepted.approvedBy}`,
          `Compensating Controls: ${env.riskAccepted.compensatingControl}`,
        ].join("\n");

        lines.push(
          "BEGIN:VEVENT",
          `UID:${deterministicEventUid(`waiver:${fleetName}:${env.deployment_env}:${env.platform}:${env.version}:${env.riskAccepted.expiresAt}`)}`,
          `DTSTAMP:${dtStamp}`,
          `DTSTART;VALUE=DATE:${wStart}`,
          `DTEND;VALUE=DATE:${wEnd}`,
          `SUMMARY:${escapeIcsText(summary)}`,
          `DESCRIPTION:${escapeIcsText(desc)}`,
          "CATEGORIES:Risk Waiver,Compliance Audit",
          "BEGIN:VALARM",
          "TRIGGER:-P14D",
          "ACTION:DISPLAY",
          `DESCRIPTION:${escapeIcsText(`Risk waiver for ${env.platform} ${env.version} expires in 14 days`)}`,
          "END:VALARM",
          "END:VEVENT",
        );
      }
    }
  }

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}
