import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type WaiverAuditEntryRow = {
  id: string;
  actor_id: string;
  actor_email: string;
  action: "approved" | "revoked";
  fleet_name: string;
  deployment_env: string;
  platform: string;
  version: string;
  expires_at: string | null;
  compensating_control: string;
  created_at: string;
};

export type FleetComplianceSnapshotRow = {
  id: string;
  fleet_name: string;
  snapshot_date: string;
  grade: "A" | "B" | "C" | "D" | "F";
  compliance_score: number;
  total_assets: number;
  critical_eol: number;
  cisa_kev_count: number;
};

interface GovernanceDatabase {
  public: {
    Tables: {
      waiver_audit_log: {
        Row: {
          id: string;
          owner_id: string;
          actor_id: string;
          actor_email: string;
          action: "approved" | "revoked";
          fleet_name: string;
          deployment_env: string;
          platform: string;
          version: string;
          expires_at: string | null;
          compensating_control: string;
          created_at: string;
        };
        Insert: {
          owner_id: string;
          actor_id: string;
          actor_email: string;
          action: "approved" | "revoked";
          fleet_name: string;
          deployment_env: string;
          platform: string;
          version: string;
          expires_at?: string | null;
          compensating_control?: string;
        };
        Update: {
          action?: "approved" | "revoked";
        };
        Relationships: [];
      };
      fleet_compliance_snapshots: {
        Row: {
          id: string;
          owner_id: string;
          fleet_name: string;
          snapshot_date: string;
          grade: "A" | "B" | "C" | "D" | "F";
          compliance_score: number;
          total_assets: number;
          critical_eol: number;
          cisa_kev_count: number;
          created_at: string;
        };
        Insert: {
          owner_id: string;
          fleet_name: string;
          snapshot_date?: string;
          grade: "A" | "B" | "C" | "D" | "F";
          compliance_score: number;
          total_assets: number;
          critical_eol: number;
          cisa_kev_count: number;
        };
        Update: {
          grade?: "A" | "B" | "C" | "D" | "F";
          compliance_score?: number;
          total_assets?: number;
          critical_eol?: number;
          cisa_kev_count?: number;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

const logWaiverSchema = z.object({
  action: z.enum(["approved", "revoked"]),
  fleetName: z.string().trim().min(1).max(160),
  deploymentEnv: z.string().trim().min(1).max(200),
  platform: z.string().trim().min(1).max(120),
  version: z.string().trim().min(1).max(80),
  expiresAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .nullable()
    .optional(),
  compensatingControl: z.string().trim().max(1000).default(""),
});

const snapshotSchema = z.object({
  fleetName: z.string().trim().min(1).max(160),
  grade: z.enum(["A", "B", "C", "D", "F"]),
  complianceScore: z.number().int().min(0).max(100),
  totalAssets: z.number().int().min(0),
  criticalEol: z.number().int().min(0),
  cisaKevCount: z.number().int().min(0),
});

export const appendWaiverAuditLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => logWaiverSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = context.supabase as unknown as SupabaseClient<GovernanceDatabase>;
    const actorEmail =
      typeof context.claims["email"] === "string" && context.claims["email"].trim()
        ? context.claims["email"].trim().toLowerCase()
        : `user-${context.userId.slice(0, 8)}@authenticated`;

    const res = await db
      .from("waiver_audit_log")
      .insert({
        owner_id: context.userId,
        actor_id: context.userId,
        actor_email: actorEmail,
        action: data.action,
        fleet_name: data.fleetName,
        deployment_env: data.deploymentEnv,
        platform: data.platform,
        version: data.version,
        expires_at: data.expiresAt ?? null,
        compensating_control: data.compensatingControl,
      })
      .select(
        "id, actor_id, actor_email, action, fleet_name, deployment_env, platform, version, expires_at, compensating_control, created_at",
      )
      .single();

    if (res.error || !res.data) {
      throw new Error("Could not persist waiver audit record.");
    }

    return {
      entry: res.data,
      verifiedActorEmail: actorEmail,
      verifiedActorId: context.userId,
    };
  });

export const listWaiverAuditLog = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase as unknown as SupabaseClient<GovernanceDatabase>;
    const res = await db
      .from("waiver_audit_log")
      .select(
        "id, actor_id, actor_email, action, fleet_name, deployment_env, platform, version, expires_at, compensating_control, created_at",
      )
      .eq("owner_id", context.userId)
      .order("created_at", { ascending: false })
      .limit(50);

    if (res.error) {
      return { entries: [] as WaiverAuditEntryRow[] };
    }
    return { entries: res.data ?? [] };
  });

export const recordFleetComplianceSnapshot = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => snapshotSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = context.supabase as unknown as SupabaseClient<GovernanceDatabase>;
    const todayIso = new Date().toISOString().slice(0, 10);

    const res = await db
      .from("fleet_compliance_snapshots")
      .upsert(
        {
          owner_id: context.userId,
          fleet_name: data.fleetName,
          snapshot_date: todayIso,
          grade: data.grade,
          compliance_score: data.complianceScore,
          total_assets: data.totalAssets,
          critical_eol: data.criticalEol,
          cisa_kev_count: data.cisaKevCount,
        },
        { onConflict: "owner_id,fleet_name,snapshot_date" },
      )
      .select(
        "id, fleet_name, snapshot_date, grade, compliance_score, total_assets, critical_eol, cisa_kev_count",
      )
      .single();

    return { snapshot: res.data ?? null };
  });

export const listFleetComplianceHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase as unknown as SupabaseClient<GovernanceDatabase>;
    const res = await db
      .from("fleet_compliance_snapshots")
      .select(
        "id, fleet_name, snapshot_date, grade, compliance_score, total_assets, critical_eol, cisa_kev_count",
      )
      .eq("owner_id", context.userId)
      .order("snapshot_date", { ascending: true })
      .limit(90);

    if (res.error) {
      return { snapshots: [] as FleetComplianceSnapshotRow[] };
    }
    return { snapshots: res.data ?? [] };
  });
