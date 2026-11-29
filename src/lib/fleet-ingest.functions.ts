import type { SupabaseClient } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

interface UserIngestDatabase {
  public: {
    Tables: {
      fleet_ingest_tokens: {
        Row: {
          id: string;
          owner_id: string;
          fleet_id: string;
          label: string;
          provider: string;
          token_prefix: string;
          token_sha256: string;
          last_used_at: string | null;
          last_ingested_count: number;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          owner_id?: string;
          fleet_id: string;
          label: string;
          provider?: string;
          token_prefix: string;
          token_sha256: string;
        };
        Update: {
          revoked_at?: string | null;
        };
        Relationships: [];
      };
      fleets: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

const createTokenSchema = z.object({
  fleetId: z.string().uuid(),
  label: z.string().trim().min(1).max(120),
  provider: z.enum([
    "AWS-SSM",
    "Azure-ARG",
    "GCP-CAI",
    "ServiceNow",
    "Jira-Assets",
    "Generic-SBOM",
  ]),
});

const revokeTokenSchema = z.object({
  tokenId: z.string().uuid(),
});

export const listFleetIngestTokens = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = context.supabase as unknown as SupabaseClient<UserIngestDatabase>;
    const res = await db
      .from("fleet_ingest_tokens")
      .select(
        "id, fleet_id, label, provider, token_prefix, last_used_at, last_ingested_count, created_at",
      )
      .eq("owner_id", context.userId)
      .is("revoked_at", null)
      .order("created_at", { ascending: false });

    if (res.error) {
      throw new Error("Could not load fleet ingest tokens.");
    }
    return { tokens: res.data ?? [] };
  });

export const createFleetIngestToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => createTokenSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = context.supabase as unknown as SupabaseClient<UserIngestDatabase>;
    // Verify caller owns target fleet
    const fleetCheck = await db
      .from("fleets")
      .select("id, name")
      .eq("id", data.fleetId)
      .eq("owner_id", context.userId)
      .maybeSingle();

    if (fleetCheck.error || !fleetCheck.data) {
      throw new Error("Select a saved account fleet before generating an ingest token.");
    }

    const { generateFleetIngestSecret } = await import("./fleet-ingest.server");
    const secret = await generateFleetIngestSecret();

    const insertRes = await db
      .from("fleet_ingest_tokens")
      .insert({
        owner_id: context.userId,
        fleet_id: data.fleetId,
        label: data.label,
        provider: data.provider,
        token_prefix: secret.tokenPrefix,
        token_sha256: secret.tokenSha256,
      })
      .select(
        "id, fleet_id, label, provider, token_prefix, last_used_at, last_ingested_count, created_at",
      )
      .single();

    if (insertRes.error || !insertRes.data) {
      throw new Error("Could not create fleet ingest token.");
    }

    // Raw token is returned once and never stored in plaintext
    return {
      token: insertRes.data,
      rawToken: secret.rawToken,
    };
  });

export const revokeFleetIngestToken = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => revokeTokenSchema.parse(input))
  .handler(async ({ data, context }) => {
    const db = context.supabase as unknown as SupabaseClient<UserIngestDatabase>;
    const res = await db
      .from("fleet_ingest_tokens")
      .update({ revoked_at: new Date().toISOString() })
      .eq("id", data.tokenId)
      .eq("owner_id", context.userId);

    if (res.error) {
      throw new Error("Could not revoke fleet ingest token.");
    }
    return { ok: true };
  });
