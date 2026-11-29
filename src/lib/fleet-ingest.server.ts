/**
 * Server-only Fleet Ingest Token Hashing & Continuous Push Ingest Handler
 * (`POST /api/v1/fleets/ingest`)
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Json } from "@/integrations/supabase/types";
import type { CatalogProduct } from "@/lib/catalog";
import { parseSbom } from "@/lib/sbom";

export const INGEST_CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Ingest-Token",
} as const;

const JSON_HEADERS = {
  ...INGEST_CORS_HEADERS,
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
} as const;

const MAX_INGEST_BYTES = 2_097_152; // 2 MiB
const TOKEN_PATTERN = /^eol_ing_[0-9a-f]{48}$/;

interface IngestDatabase {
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
          last_used_at?: string | null;
          last_ingested_count?: number;
          revoked_at?: string | null;
        };
        Relationships: [];
      };
      fleets: {
        Row: {
          id: string;
          owner_id: string;
          name: string;
          environments: Json;
          source_type: string;
          updated_at: string;
        };
        Insert: {
          owner_id?: string;
          name: string;
          environments?: Json;
          source_type?: string;
        };
        Update: {
          environments?: Json;
          source_type?: string;
          updated_at?: string;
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

export async function sha256Hex(input: string): Promise<string> {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function generateFleetIngestSecret(): Promise<{
  rawToken: string;
  tokenPrefix: string;
  tokenSha256: string;
}> {
  const randomBytes = new Uint8Array(24); // 48 hex chars
  crypto.getRandomValues(randomBytes);
  const hex = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  const rawToken = `eol_ing_${hex}`;
  const tokenPrefix = rawToken.slice(0, 16);
  const tokenSha256 = await sha256Hex(rawToken);
  return { rawToken, tokenPrefix, tokenSha256 };
}

export function extractBearerIngestToken(request: Request): string | null {
  const auth = request.headers.get("authorization") || "";
  if (auth.toLowerCase().startsWith("bearer ")) {
    return auth.slice(7).trim();
  }
  const altHeader = request.headers.get("x-ingest-token");
  if (altHeader) {
    return altHeader.trim();
  }
  return null;
}

export async function handlePostFleetIngest(request: Request): Promise<Response> {
  const rawToken = extractBearerIngestToken(request);
  if (!rawToken || !TOKEN_PATTERN.test(rawToken)) {
    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        error: "Missing or malformed fleet ingest bearer token.",
      }),
      { status: 401, headers: JSON_HEADERS },
    );
  }

  const rawBody = await request.text();
  if (!rawBody.trim()) {
    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        error: "Empty inventory payload.",
      }),
      { status: 400, headers: JSON_HEADERS },
    );
  }
  if (rawBody.length > MAX_INGEST_BYTES) {
    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        error: "Payload exceeds 2 MiB limit.",
      }),
      { status: 413, headers: JSON_HEADERS },
    );
  }

  try {
    const tokenSha256 = await sha256Hex(rawToken);
    const adminDb = supabaseAdmin as unknown as SupabaseClient<IngestDatabase>;

    const { data: tokenRow, error: tokenErr } = await adminDb
      .from("fleet_ingest_tokens")
      .select("id, owner_id, fleet_id, provider, revoked_at")
      .eq("token_sha256", tokenSha256)
      .maybeSingle();

    if (tokenErr || !tokenRow || tokenRow.revoked_at) {
      return new Response(
        JSON.stringify({
          apiVersion: "1.0",
          error: "Invalid or revoked fleet ingest token.",
        }),
        { status: 401, headers: JSON_HEADERS },
      );
    }

    const { data: fleetRow, error: fleetErr } = await adminDb
      .from("fleets")
      .select("id, name, owner_id")
      .eq("id", tokenRow.fleet_id)
      .eq("owner_id", tokenRow.owner_id)
      .maybeSingle();

    if (fleetErr || !fleetRow) {
      return new Response(
        JSON.stringify({
          apiVersion: "1.0",
          error: "Target fleet no longer exists.",
        }),
        { status: 404, headers: JSON_HEADERS },
      );
    }

    const { data: catalogRows } = await supabaseAdmin
      .from("products")
      .select("id, name, slug, vendor, category, release_cycles(*)")
      .limit(1000);

    const catalog = (Array.isArray(catalogRows) ? catalogRows : []) as unknown as CatalogProduct[];

    let parsed;
    try {
      parsed = parseSbom(rawBody, catalog, fleetRow.name);
    } catch (err) {
      return new Response(
        JSON.stringify({
          apiVersion: "1.0",
          error: err instanceof Error ? err.message : "Inventory parsing failed.",
        }),
        { status: 400, headers: JSON_HEADERS },
      );
    }

    const nowIso = new Date().toISOString();
    const { error: updateErr } = await adminDb
      .from("fleets")
      .update({
        environments: parsed.matchedEnvironments as unknown as Json,
        source_type: parsed.format === "Unknown" ? "Custom" : parsed.format,
        updated_at: nowIso,
      })
      .eq("id", fleetRow.id)
      .eq("owner_id", fleetRow.owner_id);

    if (updateErr) {
      return new Response(
        JSON.stringify({
          apiVersion: "1.0",
          error: "Failed to persist ingested fleet snapshot.",
        }),
        { status: 500, headers: JSON_HEADERS },
      );
    }

    await adminDb
      .from("fleet_ingest_tokens")
      .update({
        last_used_at: nowIso,
        last_ingested_count: parsed.matchedEnvironments.length,
      })
      .eq("id", tokenRow.id);

    const criticalEolCount = parsed.matchedEnvironments.filter(
      (e) => e.risk_level === "CRITICAL (EOL)",
    ).length;

    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        ok: true,
        fleetId: fleetRow.id,
        fleetName: fleetRow.name,
        detectedFormat: parsed.format,
        totalComponentsFound: parsed.totalComponentsFound,
        matchedCount: parsed.matchedEnvironments.length,
        unmatchedCount: parsed.unmatchedComponents.length,
        criticalEolCount,
        ingestedAt: nowIso,
      }),
      { status: 200, headers: JSON_HEADERS },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        apiVersion: "1.0",
        error: "Internal ingest error",
        detail: err instanceof Error ? err.message : String(err),
      }),
      { status: 500, headers: JSON_HEADERS },
    );
  }
}
